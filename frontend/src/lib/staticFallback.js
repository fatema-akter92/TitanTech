const cache = {}

async function loadJson(name) {
  if (!cache[name]) {
    cache[name] = fetch(`/static-api/${name}`).then((res) => {
      if (!res.ok) throw new Error(`Static data missing: ${name}`)
      return res.json()
    })
  }
  return cache[name]
}

function collectCategorySlugs(categories, targetSlug) {
  const slugs = new Set([targetSlug])
  function walk(nodes) {
    for (const node of nodes || []) {
      if (node.slug === targetSlug) {
        const addDescendants = (n) => {
          slugs.add(n.slug)
          for (const c of n.children || []) addDescendants(c)
        }
        addDescendants(node)
        return true
      }
      if (walk(node.children)) return true
    }
    return false
  }
  walk(categories)
  return slugs
}

function filterProducts(allProducts, categories, params) {
  let list = [...allProducts]

  const catParams = params.getAll('category').filter(Boolean)
  if (catParams.length) {
    const allowed = new Set()
    for (const slug of catParams) {
      for (const s of collectCategorySlugs(categories, slug)) allowed.add(s)
    }
    list = list.filter((p) => p.category && allowed.has(p.category.slug))
  }

  const brandParams = params.getAll('brand').filter(Boolean)
  if (brandParams.length) {
    const allowed = new Set(brandParams)
    list = list.filter((p) => p.brand && allowed.has(p.brand.slug))
  }

  const q = (params.get('q') || '').trim().toLowerCase()
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand?.name || '').toLowerCase().includes(q) ||
        (p.category?.name || '').toLowerCase().includes(q),
    )
  }

  if (params.get('has_discount') === 'true') {
    list = list.filter((p) => Boolean(p.compare_at_price) && p.discount_percent > 0)
  }
  if (params.get('in_stock') === 'true') {
    list = list.filter((p) => p.in_stock)
  }
  if (params.get('featured') === 'true') {
    list = list.slice(0, 12)
  }

  const minPrice = Number(params.get('min_price'))
  if (!Number.isNaN(minPrice) && params.get('min_price')) {
    list = list.filter((p) => Number(p.price_min) >= minPrice)
  }
  const maxPrice = Number(params.get('max_price'))
  if (!Number.isNaN(maxPrice) && params.get('max_price')) {
    list = list.filter((p) => Number(p.price_min) <= maxPrice)
  }
  const minRating = Number(params.get('min_rating'))
  if (!Number.isNaN(minRating) && params.get('min_rating')) {
    list = list.filter((p) => Number(p.rating_avg || 0) >= minRating)
  }

  const sort = params.get('sort')
  if (sort === 'price_asc') {
    list.sort((a, b) => Number(a.price_min) - Number(b.price_min))
  } else if (sort === 'price_desc') {
    list.sort((a, b) => Number(b.price_min) - Number(a.price_min))
  } else if (sort === 'rating') {
    list.sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0))
  } else if (sort === 'newest') {
    list.sort((a, b) => b.id - a.id)
  }

  return list
}

export async function tryStaticFallback(config) {
  if (!config || (config.method || 'get').toLowerCase() !== 'get') return null

  const rawUrl = config.url || ''
  const [pathPart, queryPart = ''] = rawUrl.split('?')
  const path = pathPart.replace(/^\/api\/v1/, '')
  const params = new URLSearchParams(queryPart)
  if (config.params) {
    for (const [k, v] of Object.entries(config.params)) {
      if (v === undefined || v === null || v === '') continue
      if (Array.isArray(v)) v.forEach((item) => params.append(k, String(item)))
      else params.set(k, String(v))
    }
  }

  if (path === '/categories/' || path === '/categories') {
    const data = await loadJson('categories.json')
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  if (path === '/brands/' || path === '/brands') {
    const data = await loadJson('brands.json')
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  if (path === '/products/' || path === '/products') {
    const [productsPayload, categories] = await Promise.all([
      loadJson('products.json'),
      loadJson('categories.json'),
    ])
    const filtered = filterProducts(productsPayload.results || [], categories, params)
    const page = Math.max(1, Number(params.get('page')) || 1)
    const pageSize = Math.max(1, Number(params.get('page_size')) || 24)
    const start = (page - 1) * pageSize
    const results = filtered.slice(start, start + pageSize)
    return {
      data: {
        count: filtered.length,
        next: start + pageSize < filtered.length ? `?page=${page + 1}` : null,
        previous: page > 1 ? `?page=${page - 1}` : null,
        results,
        facets: productsPayload.facets || {},
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }

  if (path === '/products/compare/' || path === '/products/compare') {
    const details = await loadJson('product_details.json')
    const slugs = (params.get('slugs') || '').split(',').filter(Boolean)
    const items = slugs.map((s) => details[s]).filter(Boolean)
    return { data: { results: items }, status: 200, statusText: 'OK', headers: {}, config }
  }

  const detailMatch = path.match(/^\/products\/([^/]+)\/?$/)
  if (detailMatch) {
    const details = await loadJson('product_details.json')
    const item = details[detailMatch[1]]
    if (item) return { data: item, status: 200, statusText: 'OK', headers: {}, config }
  }

  const relatedMatch = path.match(/^\/products\/([^/]+)\/(related|bought-together)\/?$/)
  if (relatedMatch) {
    const [productsPayload, details] = await Promise.all([
      loadJson('products.json'),
      loadJson('product_details.json'),
    ])
    const current = details[relatedMatch[1]]
    const all = productsPayload.results || []
    const sameCat = current?.category?.slug
      ? all.filter((p) => p.category?.slug === current.category.slug && p.slug !== current.slug)
      : all
    return {
      data: { results: (sameCat.length ? sameCat : all).slice(0, 5) },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }

  const reviewsMatch = path.match(/^\/products\/([^/]+)\/reviews\/?$/)
  if (reviewsMatch) {
    return {
      data: { count: 0, next: null, previous: null, results: [], summary: { average: null, count: 0, breakdown: {} } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }

  if (path === '/search/suggest/' || path === '/search/suggest') {
    const [productsPayload, categories, brands] = await Promise.all([
      loadJson('products.json'),
      loadJson('categories.json'),
      loadJson('brands.json'),
    ])
    const q = (params.get('q') || '').trim().toLowerCase()
    const products = q
      ? (productsPayload.results || []).filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6)
      : []
    return {
      data: {
        products,
        categories: q ? categories.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 4) : [],
        brands: q ? brands.filter((b) => b.name.toLowerCase().includes(q)).slice(0, 4) : [],
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }

  if (path === '/pc-builder/slots/' || path === '/pc-builder/slots') {
    const data = await loadJson('pc_builder_slots.json')
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  return null
}
