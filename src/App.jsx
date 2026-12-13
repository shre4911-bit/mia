import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Search, ShoppingBag } from 'lucide-react'
import { supabase } from './lib/supabase'
import { formatPrice } from './lib/prices'
import { AuthProvider } from './context/AuthContext'
import AdminDashboard from './admin/AdminDashboard'
import LoginPage from './admin/LoginPage'
import './App.css'

const demoCategories = [
  { id: 'fashion', title: 'Fashion & Clothing', slug: 'fashion', description: 'Pieces I reach for on repeat.', image_url: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=85', sort_order: 0 },
  { id: 'beauty', title: 'Beauty & Skincare', slug: 'beauty', description: 'A little everyday self-care.', image_url: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1200&q=85', sort_order: 1 },
  { id: 'jewellery', title: 'Jewellery & Accessories', slug: 'jewellery', description: 'The finishing touches.', image_url: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1200&q=85', sort_order: 2 },
  { id: 'favourites', title: 'Favourite Products', slug: 'favourites', description: 'The things I truly love.', image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85', sort_order: 3 },
  { id: 'amazon', title: 'Amazon Finds', slug: 'amazon', description: 'Little finds, big joy.', image_url: 'https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1200&q=85', sort_order: 4 },
  { id: 'home', title: 'Home & Lifestyle', slug: 'home', description: 'Thoughtful details for home.', image_url: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85', sort_order: 5 },
  { id: 'recommendations', title: 'My Recommendations', slug: 'recommendations', description: 'Curated, considered, and loved.', image_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85', sort_order: 6 },
  { id: 'contact', title: 'Contact Me', slug: 'contact', description: 'Questions and collaborations.', image_url: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85', sort_order: 7 },
]

const demoProducts = [
  { id: 'p1', category_id: 'fashion', name: 'The Everyday Tote', description: 'A roomy, beautifully simple carryall.', price: 68, original_price: 88, image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', shopping_url: 'https://www.etsy.com/', category_title: 'Fashion & Clothing' },
  { id: 'p2', category_id: 'beauty', name: 'Daily Ritual Cleanser', description: 'A gentle reset for your morning routine.', price: 32, image_url: 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85', shopping_url: 'https://www.sephora.com/', category_title: 'Beauty & Skincare' },
  { id: 'p3', category_id: 'jewellery', name: 'Sculpted Gold Hoops', description: 'Lightweight, polished, and made for every day.', price: 46, image_url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85', shopping_url: 'https://www.etsy.com/', category_title: 'Jewellery & Accessories' },
  { id: 'p4', category_id: 'home', name: 'Soft Morning Linen', description: 'A little texture makes a room feel like home.', price: 94, image_url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=900&q=85', shopping_url: 'https://www.etsy.com/', category_title: 'Home & Lifestyle' },
]

const emptyData = { profile: null, categories: [], products: [], theme: null }

function useStorefront() {
  const [data, setData] = useState(emptyData)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const previewMode = new URLSearchParams(window.location.search).get('preview') === '1'

  const load = useCallback(async () => {
    if (!supabase) {
      setData({
        profile: { display_name: 'Mia', username: '@mia', biography: 'A thoughtful edit of the things I wear, use, and love.', image_url: '' },
        categories: demoCategories,
        products: demoProducts,
        theme: { background_color: '#f8f6f2', accent_color: '#8b6555' },
      })
      setState('demo')
      return
    }

    setState('loading')
    setError('')
    let profileQuery = supabase.from('profiles').select('*').eq('id', 1)
    let categoryQuery = supabase.from('categories').select('*').order('sort_order')
    let productQuery = supabase.from('products').select('*, categories(title, slug)').order('sort_order')
    if (!previewMode) {
      profileQuery = profileQuery.eq('is_published', true)
      categoryQuery = categoryQuery.eq('is_published', true)
      productQuery = productQuery.eq('is_published', true)
    }
    const [profileResult, categoryResult, productResult, themeResult] = await Promise.all([
      profileQuery.maybeSingle(),
      categoryQuery,
      productQuery,
      supabase.from('theme_settings').select('*').eq('id', 1).maybeSingle(),
    ])
    const resultError = [profileResult, categoryResult, productResult, themeResult].find((result) => result.error)?.error
    if (resultError) {
      setError(resultError.message)
      setState('error')
      return
    }
    setData({
      profile: profileResult.data,
      categories: categoryResult.data ?? [],
      products: (productResult.data ?? []).map((product) => ({
        ...product,
        category_title: product.categories?.title ?? '',
        category_slug: product.categories?.slug ?? '',
      })),
      theme: themeResult.data,
    })
    setState('ready')
  }, [previewMode])

  useEffect(() => {
    const timer = window.setTimeout(() => load(), 0)
    return () => window.clearTimeout(timer)
  }, [load])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase.channel('mia-public-storefront')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'theme_settings' }, () => load())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [load])
  return { ...data, state, error, reload: load, previewMode }
}

function Brand({ compact = false }) {
  return <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/" aria-label="Mia home">mia<span>.</span></Link>
}

function SiteHeader() {
  return (
    <header className="site-header">
      <Brand />
      <nav aria-label="Main navigation">
        <Link to="/">Discover</Link>
        <a href="/#collections">Collections</a>
        <a href="/#edit">The edit</a>
      </nav>
      <Link to="/admin" className="header-admin" aria-label="Owner sign in"><ShoppingBag size={17} /> <span>Owner login</span></Link>
    </header>
  )
}

function Image({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false)
  return src && !failed
    ? <img className={className} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
    : <div className={`image-fallback ${className}`} role="img" aria-label={alt}><ShoppingBag size={24} /></div>
}

function ProductCard({ product, index = 0 }) {
  const price = formatPrice(product.price)
  const originalPrice = price ? formatPrice(product.original_price) : null

  return (
    <a className="product-card" href={product.shopping_url} target="_blank" rel="noopener noreferrer" style={{ '--card-delay': `${index * 45}ms` }}>
      <div className="product-image-wrap">
        <Image src={product.image_url} alt={product.name} className="product-image" />
        <span className="product-open" aria-label="Opens shopping destination"><ArrowUpRight size={17} /></span>
      </div>
      <p className="eyebrow">{product.category_title || product.categories?.title || 'Curated find'}</p>
      <h3>{product.name}</h3>
      <p className="product-description">{product.description}</p>
      {price && <div className="price-line">
        <strong>{price}</strong>
        {originalPrice && <del>{originalPrice}</del>}
      </div>}
    </a>
  )
}

function CategoryCard({ category, index, previewMode }) {
  return (
    <Link className={`category-card category-card-${index % 4}`} to={`/category/${category.slug}${previewMode ? '?preview=1' : ''}`}>
      <Image src={category.image_url} alt="" className="category-image" />
      <div className="category-overlay" />
      <div className="category-copy">
        <span className="category-kicker">Collection {String(index + 1).padStart(2, '0')}</span>
        <h3>{category.title}</h3>
        <span className="category-description">{category.description}</span>
      </div>
      <span className="category-arrow"><ArrowRight size={18} /></span>
    </Link>
  )
}

function LoadNotice({ state, error, onRetry }) {
  if (state === 'loading') return <div className="notice" role="status"><span className="spinner" /> Finding your favourites…</div>
  if (state === 'error') return <div className="notice error-notice" role="alert">We couldn’t load the shop: {error} <button onClick={onRetry}>Try again</button></div>
  if (state === 'demo') return <div className="demo-notice">Preview mode · Add Supabase credentials to publish your own shop.</div>
  return null
}

function HomePage() {
  const { profile, categories, products, theme, state, error, reload, previewMode } = useStorefront()
  const [search, setSearch] = useState('')
  const filteredProducts = useMemo(() => products.filter((product) => `${product.name} ${product.description} ${product.category_title}`.toLowerCase().includes(search.toLowerCase())), [products, search])

  return (
    <main className="storefront" style={{ '--site-bg': theme?.background_color || '#f8f6f2', '--site-accent': theme?.accent_color || '#8b6555' }}>
      <SiteHeader />
      {previewMode && <div className="preview-notice">Preview mode · Saved drafts are visible to the owner only.</div>}
      <LoadNotice state={state} error={error} onRetry={reload} />
      <section className="hero-section">
        <div className="hero-content">
          <p className="eyebrow">Curated by {profile?.display_name || 'Mia'} · {profile?.username || '@mia'}</p>
          <h1>Good things,<br /><em>gathered.</em></h1>
          <p className="hero-bio">{profile?.biography || 'A thoughtfully collected edit of the pieces that make everyday feel a little more special.'}</p>
          <a className="button button-dark" href="#collections">Explore the edit <ArrowDown size={16} /></a>
        </div>
        <div className="hero-portrait">
          {profile?.image_url
            ? <Image src={profile.image_url} alt={profile.display_name || 'Mia'} className="portrait-image" />
            : <Image src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=90" alt="Mia, curator of the shop" className="portrait-image" />}
          <div className="portrait-stamp"><span>THE MIA EDIT</span><strong>things worth<br />keeping</strong></div>
          <span className="hero-index">No. 01 — Made with intention</span>
        </div>
        <div className="hero-monogram" aria-hidden="true">M.</div>
      </section>

      <section className="collection-section section-shell" id="collections">
        <div className="section-heading">
          <div><p className="eyebrow">A little bit of everything</p><h2>Browse the collections<span>.</span></h2></div>
          <p>Thoughtful finds for getting dressed, feeling good, and making a home.</p>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => <CategoryCard key={category.id} category={category} index={index} previewMode={previewMode} />)}
        </div>
        {state === 'ready' && !categories.length && <p className="empty-copy">Collections are being curated. Check back soon.</p>}
      </section>

      <section className="edit-section section-shell" id="edit">
        <div className="section-heading edit-heading">
          <div><p className="eyebrow">Personally picked, always</p><h2>The Mia edit<span>.</span></h2></div>
          <label className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the edit" aria-label="Search products" /></label>
        </div>
        <div className="product-grid">
          {filteredProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
        </div>
        {state === 'ready' && !filteredProducts.length && <p className="empty-copy">No finds match that search yet.</p>}
      </section>
      <footer className="site-footer"><Brand compact /><span>Curated with care. Shared with you.</span><span>© {new Date().getFullYear()} Mia</span></footer>
    </main>
  )
}

function CategoryPage() {
  const { slug } = useParams()
  return <CategoryContent key={slug} slug={slug} />
}

function CategoryContent({ slug }) {
  const { categories, products, theme, state, error, reload, previewMode } = useStorefront()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(slug)
  const category = categories.find((item) => item.slug === slug)
  const visibleProducts = products.filter((product) => {
    const belongs = product.category_slug === filter || product.categories?.slug === filter || product.category_id === categories.find((item) => item.slug === filter)?.id
    return belongs && `${product.name} ${product.description}`.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <main className="storefront category-page" style={{ '--site-bg': theme?.background_color || '#f8f6f2', '--site-accent': theme?.accent_color || '#8b6555' }}>
      <SiteHeader />
      {new URLSearchParams(window.location.search).get('preview') === '1' && <div className="preview-notice">Preview mode · Saved drafts are visible to the owner only.</div>}
      <div className="category-top section-shell">
        <Link to={previewMode ? '/?preview=1' : '/'} className="back-link"><ArrowLeft size={16} /> Back to the edit</Link>
        <div className="category-page-title">
          <p className="eyebrow">The Mia collections</p>
          <h1>{category?.title || 'Collection'}<span>.</span></h1>
          <p>{category?.description}</p>
        </div>
        <div className="category-tools">
          <label className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find something..." aria-label="Search this collection" /></label>
          <select aria-label="Filter by collection" value={filter} onChange={(event) => setFilter(event.target.value)}>
            {categories.map((item) => <option value={item.slug} key={item.id}>{item.title}</option>)}
          </select>
        </div>
        <LoadNotice state={state} error={error} onRetry={reload} />
        <div className="product-grid category-products">{visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div>
        {!visibleProducts.length && state !== 'loading' && <p className="empty-copy">Nothing here just yet. A few lovely things are on their way.</p>}
      </div>
      <footer className="site-footer"><Brand compact /><span>Curated with care. Shared with you.</span><Link to={previewMode ? '/?preview=1' : '/'}>All collections <ArrowRight size={14} /></Link></footer>
    </main>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/category/:slug" element={<CategoryPage />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin/*" element={<AdminDashboard />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>
}
