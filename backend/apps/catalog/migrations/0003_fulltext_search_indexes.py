"""
FULLTEXT indexes for keyword search (PRD §6.5).

Django has no declarative FULLTEXT index, so these are raw DDL. They are what
make MATCH ... AGAINST viable on the product list endpoint, which carries a
p95 < 500ms budget (PRD §9.1).
"""
from django.db import migrations

CREATE_PRODUCT_FT = (
    "CREATE FULLTEXT INDEX catalog_product_ft "
    "ON catalog_product (name, description)"
)
DROP_PRODUCT_FT = "DROP INDEX catalog_product_ft ON catalog_product"

CREATE_VARIANT_FT = (
    "CREATE FULLTEXT INDEX catalog_variant_sku_ft "
    "ON catalog_product_variant (sku)"
)
DROP_VARIANT_FT = "DROP INDEX catalog_variant_sku_ft ON catalog_product_variant"


def _create_fulltext_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    schema_editor.execute(CREATE_PRODUCT_FT)
    schema_editor.execute(CREATE_VARIANT_FT)


def _drop_fulltext_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    schema_editor.execute(DROP_PRODUCT_FT)
    schema_editor.execute(DROP_VARIANT_FT)


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0002_initial"),
    ]

    operations = [
        migrations.RunPython(
            code=_create_fulltext_indexes,
            reverse_code=_drop_fulltext_indexes,
        ),
    ]
