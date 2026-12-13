import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Check, Eye, LayoutDashboard, LogOut, Package, Palette, Save, Trash2, Upload, UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/auth'
import { Brand } from './Shared'
import { formatPrice, parseOptionalPrice } from '../lib/prices'

const blankCategory = { title: '', slug: '', description: '', image_url: '', sort_order: 0, is_published: true }
const blankProduct = { category_id: '', name: '', description: '', price: '', original_price: '', image_url: '', shopping_url: '', sort_order: 0, is_published: true }
const blankProfile = { display_name: 'Mia', username: '@mia', biography: '', image_url: '' }
const blankTheme = { background_color: '#f8f6f2', accent_color: '#8b6555' }

const menu = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'categories', label: 'Collections', icon: Package },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'theme', label: 'Theme', icon: Palette },
]

export default function AdminDashboard() {
  const { user, isOwner, loading: authLoading, error: authError } = useAuth()
  const [active, setActive] = useState('overview')
  const [content, setContent] = useState({ categories: [], products: [], profile: null, theme: null })
  const [profile, setProfile] = useState(blankProfile)
  const [theme, setTheme] = useState(blankTheme)
  const [categoryForm, setCategoryForm] = useState(blankCategory)
  const [productForm, setProductForm] = useState(blankProduct)
  const [editingCategory, setEditingCategory] = useState(null)
  const [editingProduct, setEditingProduct] = useState(null)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const loadContent = useCallback(async () => {
    if (!supabase || !isOwner) return
    setLoading(true)
    setError('')
    const [profileResult, categoryResult, productResult, themeResult] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', 1).maybeSingle(),
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('theme_settings').select('*').eq('id', 1).maybeSingle(),
    ])
    const loadError = [profileResult, categoryResult, productResult, themeResult].find((result) => result.error)?.error
    if (loadError) {
      setError(loadError.message)
      setLoading(false)
      return
    }
    const next = {
      profile: profileResult.data,
      categories: categoryResult.data ?? [],
      products: productResult.data ?? [],
      theme: themeResult.data,
    }
    setContent(next)
    setProfile(next.profile ? { ...blankProfile, ...next.profile } : blankProfile)
    setTheme(next.theme ? { ...blankTheme, ...next.theme } : blankTheme)
    setLoading(false)
  }, [isOwner])

  useEffect(() => {
    const timer = window.setTimeout(() => loadContent(), 0)
    return () => window.clearTimeout(timer)
  }, [loadContent])

  const runSave = async (successMessage, operation) => {
    setSaving(true)
    setNotice('')
    setError('')
    try {
      const { error: operationError } = await operation()
      if (operationError) throw operationError
      setNotice(successMessage)
      await loadContent()
    } catch (saveError) {
      setError(saveError.message || 'The change could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const uploadImage = async (event, folder, onUploaded) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file to upload.')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Images must be 8 MB or smaller.')
      return
    }
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    setUploading(folder)
    setError('')
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${user.id}/${folder}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('mia-assets').upload(path, file, { cacheControl: '3600', upsert: false })
      if (uploadError) throw uploadError
      const { data } = supabase.storage.from('mia-assets').getPublicUrl(path)
      onUploaded(data.publicUrl)
      setNotice('Image uploaded. Save your changes to publish it.')
    } catch (uploadError) {
      setError(uploadError.message || 'Image upload failed.')
    } finally {
      setUploading('')
    }
  }

  const saveProfile = (event) => {
    event.preventDefault()
    runSave('Profile saved and published.', () => supabase.from('profiles').upsert({ ...profile, id: 1, is_published: true, updated_at: new Date().toISOString() }))
  }

  const saveTheme = (event) => {
    event.preventDefault()
    runSave('Theme saved and published.', () => supabase.from('theme_settings').upsert({ ...theme, id: 1, updated_at: new Date().toISOString() }))
  }

  const saveCategory = (event) => {
    event.preventDefault()
    const category = { ...categoryForm, owner_id: user.id, sort_order: Number(categoryForm.sort_order) || 0 }
    runSave(editingCategory ? 'Collection updated.' : 'Collection created.', () => editingCategory
      ? supabase.from('categories').update(category).eq('id', editingCategory)
      : supabase.from('categories').insert(category))
    setCategoryForm(blankCategory)
    setEditingCategory(null)
  }

  const saveProduct = (event) => {
    event.preventDefault()
    const price = parseOptionalPrice(productForm.price)
    const originalPrice = parseOptionalPrice(productForm.original_price)
    if (!price.valid || !originalPrice.valid) {
      setError('Prices must be valid non-negative amounts.')
      return
    }

    const product = {
      ...productForm,
      owner_id: user.id,
      price: price.value,
      original_price: originalPrice.value,
      sort_order: Number(productForm.sort_order) || 0,
    }
    runSave(editingProduct ? 'Product updated.' : 'Product created.', () => editingProduct
      ? supabase.from('products').update(product).eq('id', editingProduct)
      : supabase.from('products').insert(product))
    setProductForm(blankProduct)
    setEditingProduct(null)
  }

  const deleteRow = (table, id, label) => {
    if (!window.confirm(`Delete this ${label}? This cannot be undone.`)) return
    runSave(`${label[0].toUpperCase()}${label.slice(1)} deleted.`, () => supabase.from(table).delete().eq('id', id))
  }

  const reorder = async (table, records, currentIndex, direction) => {
    const otherIndex = currentIndex + direction
    if (otherIndex < 0 || otherIndex >= records.length) return
    const next = [...records]
    ;[next[currentIndex], next[otherIndex]] = [next[otherIndex], next[currentIndex]]
    setSaving(true)
    setError('')
    setNotice('')
    const results = await Promise.all(next.map((row, index) => supabase.from(table).update({ sort_order: index }).eq('id', row.id)))
    const reorderError = results.find((result) => result.error)?.error
    if (reorderError) setError(reorderError.message)
    else {
      setNotice(`${table === 'categories' ? 'Collection' : 'Product'} order updated.`)
      await loadContent()
    }
    setSaving(false)
  }

  const sortedCategories = useMemo(() => [...content.categories].sort((a, b) => a.sort_order - b.sort_order), [content.categories])
  const sortedProducts = useMemo(() => [...content.products].sort((a, b) => a.sort_order - b.sort_order), [content.products])

  if (authLoading) return <div className="admin-loading"><span className="spinner" /> Verifying owner access…</div>
  if (!supabase) return <Navigate to="/admin/login" replace />
  if (!user) return <Navigate to="/admin/login" replace />
  if (!isOwner) {
    return (
      <main className="access-denied">
        <Brand /><h1>Private studio<span>.</span></h1>
        <p>This account does not have owner access to manage this shop.</p>
        {authError && <p className="form-alert">{authError}</p>}
        <button className="button button-outline" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </main>
    )
  }

  const editCategory = (item) => {
    setEditingCategory(item.id)
    setCategoryForm({ ...blankCategory, ...item })
    setActive('categories')
  }
  const editProduct = (item) => {
    setEditingProduct(item.id)
    setProductForm({ ...blankProduct, ...item, price: item.price == null ? '' : String(item.price), original_price: item.original_price == null ? '' : String(item.original_price) })
    setActive('products')
  }
  const signOut = async () => { await supabase.auth.signOut() }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Brand />
        <p className="sidebar-caption">YOUR STUDIO</p>
        <nav aria-label="Admin navigation">
          {menu.map(({ id, label, icon: Icon }) => <button key={id} className={active === id ? 'active' : ''} onClick={() => setActive(id)}><Icon size={18} />{label}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/?preview=1" target="_blank"><Eye size={17} /> Preview shop</Link>
          <button onClick={signOut}><LogOut size={17} /> Sign out</button>
          <div className="owner-badge"><span>{(user.email || 'M').slice(0, 1).toUpperCase()}</span><div><strong>Owner</strong><small>{user.email}</small></div></div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar"><div><span className="admin-top-label">MIA / STUDIO</span><strong>{menu.find((item) => item.id === active)?.label}</strong></div><Link to="/?preview=1" target="_blank" className="button button-outline preview-button"><Eye size={16} /> Preview shop</Link></header>
        <div className="admin-content">
          <div className="admin-welcome"><div><p className="eyebrow">Good to see you</p><h1>{active === 'overview' ? 'Your shop, at a glance.' : menu.find((item) => item.id === active)?.label + '.'}</h1></div><span className="live-pill"><i /> Changes publish when saved</span></div>
          {error && <div className="admin-alert" role="alert">{error}</div>}
          {notice && <div className="admin-success" role="status"><Check size={16} /> {notice}</div>}
          {loading && <div className="inline-loading"><span className="spinner" /> Syncing your shop…</div>}

          {active === 'overview' && <section className="overview-panel">
            <div className="stat-grid">
              <article><span>Collections</span><strong>{content.categories.length}</strong><small>Curated spaces</small></article>
              <article><span>Products</span><strong>{content.products.length}</strong><small>In your edit</small></article>
              <article><span>Shop status</span><strong className="status-live">Live</strong><small>Publicly discoverable</small></article>
            </div>
            <div className="admin-card overview-card">
              <div><p className="eyebrow">Your public storefront</p><h2>{profile.display_name || 'Mia'}’s edit is ready.</h2><p>Changes saved here are stored in Supabase and shared across your devices.</p><Link className="button button-dark" to="/?preview=1" target="_blank">Preview your shop <Eye size={16} /></Link></div>
              <div className="overview-art"><span>mia.</span><small>GOOD THINGS, GATHERED.</small></div>
            </div>
            <div className="quick-links"><button onClick={() => setActive('profile')}><UserRound size={18} /><span><b>Refine your profile</b><small>Photo, name, and introduction</small></span><ArrowLeft className="quick-arrow" size={16} /></button><button onClick={() => setActive('products')}><Package size={18} /><span><b>Add a product</b><small>Share something worth keeping</small></span><ArrowLeft className="quick-arrow" size={16} /></button></div>
          </section>}

          {active === 'profile' && <section className="admin-card editor-card"><div className="card-heading"><div><p className="eyebrow">Your introduction</p><h2>Profile details</h2></div></div>
            <form className="admin-form" onSubmit={saveProfile}>
              <div className="form-grid">
                <label>Display name<input value={profile.display_name} onChange={(event) => setProfile({ ...profile, display_name: event.target.value })} required /></label>
                <label>Username<input value={profile.username} onChange={(event) => setProfile({ ...profile, username: event.target.value })} /></label>
              </div>
              <label>Biography<textarea rows="4" maxLength="400" value={profile.biography} onChange={(event) => setProfile({ ...profile, biography: event.target.value })} placeholder="A few words about your edit…" /></label>
              <label>Profile image URL<input type="url" value={profile.image_url} onChange={(event) => setProfile({ ...profile, image_url: event.target.value })} placeholder="https://…" /></label>
              <label className="upload-button"><Upload size={16} />{uploading === 'profile' ? 'Uploading…' : 'Upload profile image'}<input type="file" accept="image/*" disabled={Boolean(uploading)} onChange={(event) => uploadImage(event, 'profile', (url) => setProfile((current) => ({ ...current, image_url: url })))} /></label>
              {profile.image_url && <div className="image-preview"><img src={profile.image_url} alt="Profile preview" /><span>Profile image preview</span></div>}
              <div className="form-actions"><span>Visible to every visitor when published.</span><button className="button button-dark" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save profile'}</button></div>
            </form>
          </section>}

          {active === 'categories' && <div className="manage-grid">
            <section className="admin-card editor-card"><div className="card-heading"><div><p className="eyebrow">{editingCategory ? 'Make it yours' : 'Add a new space'}</p><h2>{editingCategory ? 'Edit collection' : 'New collection'}</h2></div>{editingCategory && <button className="text-button" onClick={() => { setEditingCategory(null); setCategoryForm(blankCategory) }}>Cancel</button>}</div>
              <form className="admin-form" onSubmit={saveCategory}>
                <label>Collection name<input required value={categoryForm.title} onChange={(event) => setCategoryForm({ ...categoryForm, title: event.target.value, slug: categoryForm.slug || event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') })} /></label>
                <label>Page address<input required pattern="[a-z0-9-]+" value={categoryForm.slug} onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} /><small>Use lowercase letters, numbers, and hyphens.</small></label>
                <label>Description<textarea rows="3" value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} /></label>
                <label>Thumbnail image URL<input type="url" value={categoryForm.image_url} onChange={(event) => setCategoryForm({ ...categoryForm, image_url: event.target.value })} placeholder="https://…" /></label>
                <label className="upload-button"><Upload size={16} />{uploading === 'category' ? 'Uploading…' : 'Upload thumbnail'}<input type="file" accept="image/*" disabled={Boolean(uploading)} onChange={(event) => uploadImage(event, 'category', (url) => setCategoryForm((current) => ({ ...current, image_url: url })))} /></label>
                <label className="check-label"><input type="checkbox" checked={categoryForm.is_published} onChange={(event) => setCategoryForm({ ...categoryForm, is_published: event.target.checked })} /> Publish this collection</label>
                <button className="button button-dark full-button" disabled={saving}><Save size={16} />{saving ? 'Saving…' : editingCategory ? 'Save collection' : 'Create collection'}</button>
              </form>
            </section>
            <section className="admin-card list-card"><div className="card-heading"><div><p className="eyebrow">Your storefront</p><h2>Collections <span className="count-badge">{sortedCategories.length}</span></h2></div></div>
              <div className="manage-list">{sortedCategories.map((item, index) => <article className="manage-row" key={item.id}><img src={item.image_url || ''} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /><div className="manage-row-copy"><strong>{item.title}</strong><small>/{item.slug} · {item.is_published ? 'Published' : 'Draft'}</small></div><div className="row-actions"><button title="Move up" disabled={index === 0 || saving} onClick={() => reorder('categories', sortedCategories, index, -1)}><ArrowUp size={15} /></button><button title="Move down" disabled={index === sortedCategories.length - 1 || saving} onClick={() => reorder('categories', sortedCategories, index, 1)}><ArrowDown size={15} /></button><button title="Edit" onClick={() => editCategory(item)}>Edit</button><button title="Delete" onClick={() => deleteRow('categories', item.id, 'collection')}><Trash2 size={15} /></button></div></article>)}
                {!sortedCategories.length && <p className="empty-copy">Your collections will appear here.</p>}</div>
            </section>
          </div>}

          {active === 'products' && <div className="manage-grid">
            <section className="admin-card editor-card"><div className="card-heading"><div><p className="eyebrow">{editingProduct ? 'Update your pick' : 'Share a new find'}</p><h2>{editingProduct ? 'Edit product' : 'New product'}</h2></div>{editingProduct && <button className="text-button" onClick={() => { setEditingProduct(null); setProductForm(blankProduct) }}>Cancel</button>}</div>
              <form className="admin-form" onSubmit={saveProduct}>
                <label>Product name<input required value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} /></label>
                <label>Collection<select required value={productForm.category_id} onChange={(event) => setProductForm({ ...productForm, category_id: event.target.value })}><option value="">Choose collection</option>{sortedCategories.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
                <label>Description<textarea rows="3" value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></label>
                <div className="form-grid"><label>Price <span className="optional">(optional)</span><input type="number" min="0" step="0.01" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></label><label>Original price <span className="optional">(optional)</span><input type="number" min="0" step="0.01" value={productForm.original_price} onChange={(event) => setProductForm({ ...productForm, original_price: event.target.value })} /></label></div>
                <label>Shopping URL<input required type="url" value={productForm.shopping_url} onChange={(event) => setProductForm({ ...productForm, shopping_url: event.target.value })} placeholder="https://…" /></label>
                <label>Product image URL<input type="url" value={productForm.image_url} onChange={(event) => setProductForm({ ...productForm, image_url: event.target.value })} placeholder="https://…" /></label>
                <label className="upload-button"><Upload size={16} />{uploading === 'product' ? 'Uploading…' : 'Upload product image'}<input type="file" accept="image/*" disabled={Boolean(uploading)} onChange={(event) => uploadImage(event, 'product', (url) => setProductForm((current) => ({ ...current, image_url: url })))} /></label>
                <label className="check-label"><input type="checkbox" checked={productForm.is_published} onChange={(event) => setProductForm({ ...productForm, is_published: event.target.checked })} /> Publish this product</label>
                <button className="button button-dark full-button" disabled={saving || !sortedCategories.length}><Save size={16} />{saving ? 'Saving…' : editingProduct ? 'Save product' : 'Add product'}</button>
                {!sortedCategories.length && <small>Create a collection before adding products.</small>}
              </form>
            </section>
            <section className="admin-card list-card"><div className="card-heading"><div><p className="eyebrow">Your edit</p><h2>Products <span className="count-badge">{sortedProducts.length}</span></h2></div></div>
              <div className="manage-list">{sortedProducts.map((item, index) => {
                const price = formatPrice(item.price)
                const category = sortedCategories.find((entry) => entry.id === item.category_id)?.title || 'Unsorted'
                const status = item.is_published ? 'Published' : 'Draft'
                return <article className="manage-row product-manage-row" key={item.id}><img src={item.image_url || ''} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /><div className="manage-row-copy"><strong>{item.name}</strong><small>{[price, category, status].filter(Boolean).join(' · ')}</small></div><div className="row-actions"><button title="Move up" disabled={index === 0 || saving} onClick={() => reorder('products', sortedProducts, index, -1)}><ArrowUp size={15} /></button><button title="Move down" disabled={index === sortedProducts.length - 1 || saving} onClick={() => reorder('products', sortedProducts, index, 1)}><ArrowDown size={15} /></button><button title="Edit" onClick={() => editProduct(item)}>Edit</button><button title="Delete" onClick={() => deleteRow('products', item.id, 'product')}><Trash2 size={15} /></button></div></article>
              })}
                {!sortedProducts.length && <p className="empty-copy">Your product picks will appear here.</p>}</div>
            </section>
          </div>}

          {active === 'theme' && <section className="admin-card editor-card theme-card"><div className="card-heading"><div><p className="eyebrow">Set the mood</p><h2>Shop colours</h2></div></div><form className="admin-form theme-form" onSubmit={saveTheme}>
            <p>Choose soft, considered colours for your storefront. Updates are saved to your shop and sync across devices.</p>
            <label>Page background<div className="color-control"><input type="color" value={theme.background_color} onChange={(event) => setTheme({ ...theme, background_color: event.target.value })} /><input value={theme.background_color} onChange={(event) => setTheme({ ...theme, background_color: event.target.value })} pattern="^#[0-9A-Fa-f]{6}$" /></div></label>
            <label>Accent colour<div className="color-control"><input type="color" value={theme.accent_color} onChange={(event) => setTheme({ ...theme, accent_color: event.target.value })} /><input value={theme.accent_color} onChange={(event) => setTheme({ ...theme, accent_color: event.target.value })} pattern="^#[0-9A-Fa-f]{6}$" /></div></label>
            <div className="theme-preview" style={{ backgroundColor: theme.background_color }}><span style={{ color: theme.accent_color }}>mia.</span><p>Good things,<br /><em>gathered.</em></p><button type="button" style={{ backgroundColor: theme.accent_color }}>Explore the edit</button></div>
            <button className="button button-dark" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save theme'}</button>
          </form></section>}
        </div>
      </main>
    </div>
  )
}
