import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  BookOpen,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Eye,
  EyeOff,
  Image as ImageIcon,
} from 'lucide-react';
import api from '../../services/api';

const SUGGESTED_TAGS = [
  'Anxiety',
  'Burnout',
  'Relationships',
  'Self-Care',
  'Mindfulness',
  'Therapy Guide',
];

const EMPTY_FORM = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  coverImageUrl: '',
  categoryTag: 'Self-Care',
  status: 'draft',
};

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDate(isoStr) {
  if (!isoStr) return 'Unpublished';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminJournalTab() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Row actions
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const showNotice = (msg) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const fetchPosts = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await api.get('/posts/admin/all');
      const raw = res.data?.data || res.data || [];
      setPosts(Array.isArray(raw) ? raw : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load journal posts.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await api.get('/posts/admin/all');
        if (!active) return;
        const raw = res.data?.data || res.data || [];
        setPosts(Array.isArray(raw) ? raw : []);
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load journal posts.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const published = posts.filter((p) => p.status === 'published').length;
    const drafts = posts.filter((p) => p.status !== 'published').length;
    return { published, drafts, total: posts.length };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title?.toLowerCase().includes(q) ||
        p.slug?.toLowerCase().includes(q) ||
        p.categoryTag?.toLowerCase().includes(q)
      );
    });
  }, [posts, statusFilter, searchQuery]);

  const openCreateForm = () => {
    setEditingId(null);
    setSlugTouched(false);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (post) => {
    setEditingId(post._id);
    setSlugTouched(true);
    setForm({
      title: post.title || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      content: post.content || '',
      coverImageUrl: post.coverImageUrl || '',
      categoryTag: post.categoryTag || '',
      status: post.status || 'draft',
    });
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError('');
  };

  // Close modal with Escape and lock background scroll without layout shift
  useEffect(() => {
    if (!formOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) closeForm();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [formOpen, saving]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const title = form.title.trim();
    const slug = slugify(form.slug || title);
    const excerpt = form.excerpt.trim();
    const content = form.content.trim();
    const coverImageUrl = form.coverImageUrl.trim();
    const categoryTag = form.categoryTag.trim();

    if (!title || !slug) {
      setFormError('Title and slug are required.');
      return;
    }
    if (excerpt.length > 250) {
      setFormError('Excerpt must be 250 characters or fewer.');
      return;
    }
    if (coverImageUrl && !/^https?:\/\//i.test(coverImageUrl)) {
      setFormError('Cover image URL must start with https:// or http://');
      return;
    }

    const payload = {
      title,
      slug,
      excerpt,
      content,
      coverImageUrl,
      categoryTag,
      status: form.status === 'published' ? 'published' : 'draft',
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/posts/${editingId}`, payload);
        const updated = res.data?.data || res.data;
        setPosts((prev) =>
          prev.map((p) => (p._id === editingId ? { ...p, ...updated } : p))
        );
        showNotice(`Updated "${title}".`);
      } else {
        const res = await api.post('/posts', payload);
        const created = res.data?.data || res.data;
        setPosts((prev) => [created, ...prev]);
        showNotice(
          payload.status === 'published'
            ? `Published "${title}".`
            : `Saved draft "${title}".`
        );
      }
      closeForm();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save journal post.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (post) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    setBusyId(post._id);
    setError('');
    try {
      const res = await api.put(`/posts/${post._id}`, {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt || '',
        content: post.content || '',
        coverImageUrl: post.coverImageUrl || '',
        categoryTag: post.categoryTag || '',
        status: nextStatus,
      });
      const updated = res.data?.data || res.data;
      setPosts((prev) =>
        prev.map((p) => (p._id === post._id ? { ...p, ...updated } : p))
      );
      showNotice(
        nextStatus === 'published'
          ? `Published "${post.title}".`
          : `Moved "${post.title}" to drafts.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update post status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (post) => {
    setBusyId(post._id);
    setError('');
    try {
      await api.delete(`/posts/${post._id}`);
      setPosts((prev) => prev.filter((p) => p._id !== post._id));
      setConfirmDeleteId(null);
      showNotice(`Deleted "${post.title}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete post.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-ink-900/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-serif text-xl sm:text-2xl text-ink-900">Journal CMS</h2>
          <p className="text-xs text-ink-500">
            {loading
              ? 'Loading articles...'
              : `${counts.published} published · ${counts.drafts} drafts`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchPosts}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 bg-alabaster hover:bg-sand px-4 py-2 rounded-full border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-5 py-2 rounded-full transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Article</span>
          </button>
        </div>
      </div>

      {/* Notices & Errors */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 p-3.5 rounded-2xl bg-sage-50 border border-sage-200 text-sm text-sage-800"
          >
            <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0" />
            <span>{notice}</span>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="flex items-center gap-2 p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
          >
            <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Edit Article Modal Popup */}
      <AnimatePresence>
        {formOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !saving) closeForm();
            }}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit Article' : 'Write New Article'}
            className="fixed inset-0 z-50 bg-ink-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl border border-ink-900/10 shadow-2xl flex flex-col overflow-hidden my-auto"
            >
              {/* Sticky Modal Header */}
              <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-sage-200/70 bg-gold-soft-gradient shrink-0">
                <h3 className="font-serif text-xl sm:text-2xl text-ink-900">
                  {editingId ? 'Edit Article' : 'Write New Article'}
                </h3>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Close editor"
                  className="p-2 rounded-full text-ink-500 hover:text-ink-900 hover:bg-sand/70 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="p-5 sm:p-7 overflow-y-auto space-y-5 flex-1">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 p-3 rounded-xl bg-terracotta-500/10 border border-terracotta-500/30 text-xs sm:text-sm text-ink-900"
                  >
                    <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Title <span className="text-terracotta-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => {
                        const value = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title: value,
                          slug: slugTouched ? prev.slug : slugify(value),
                        }));
                      }}
                      placeholder="e.g., Grounding Techniques for Late-Night Overthinking"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      URL Slug <span className="text-terracotta-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                      }}
                      placeholder="grounding-techniques-overthinking"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Category Tag
                    </label>
                    <input
                      type="text"
                      value={form.categoryTag}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, categoryTag: e.target.value }))
                      }
                      placeholder="Anxiety, Burnout, Self-Care..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {SUGGESTED_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, categoryTag: tag }))}
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border cursor-pointer ${
                            form.categoryTag === tag
                              ? 'bg-gold-gradient text-white border-transparent shadow-xs'
                              : 'bg-alabaster text-ink-600 border-ink-900/10 hover:bg-sand'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Status
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-sand/60 border border-ink-900/5">
                      {['draft', 'published'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, status: st }))}
                          className={`py-2 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                            form.status === st
                              ? 'bg-white text-ink-900 shadow-xs'
                              : 'text-ink-500 hover:text-ink-900'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Cover Image URL (Optional)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3 items-start">
                      <input
                        type="url"
                        value={form.coverImageUrl}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                        }
                        placeholder="https://..."
                        className="flex-1 w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                      />
                      {form.coverImageUrl && /^https?:\/\//i.test(form.coverImageUrl) && (
                        <img
                          src={form.coverImageUrl}
                          alt="Cover preview"
                          className="w-20 h-12 rounded-lg object-cover border border-ink-900/10 shrink-0"
                        />
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-ink-700">
                        Excerpt (Short Summary)
                      </label>
                      <span
                        className={`text-[11px] ${
                          form.excerpt.length > 235
                            ? 'text-terracotta-500 font-semibold'
                            : 'text-ink-500'
                        }`}
                      >
                        {form.excerpt.length} / 250
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={250}
                      value={form.excerpt}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, excerpt: e.target.value }))
                      }
                      placeholder="A calm 1–2 sentence preview displayed on the Journal page..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Article Content
                    </label>
                    <p className="text-[11px] text-ink-500 mb-1.5">
                      Separate paragraphs with a blank line. Prefix headings with{' '}
                      <code className="bg-sand/70 px-1 rounded">## </code> for section titles.
                    </p>
                    <textarea
                      rows={8}
                      value={form.content}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, content: e.target.value }))
                      }
                      placeholder={
                        'Start writing your article here...\n\n## A gentle first step\nShare practical, compassionate guidance...'
                      }
                      className="w-full px-3.5 py-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="flex flex-wrap items-center justify-end gap-3 px-6 py-4 border-t border-ink-900/10 bg-alabaster/60 shrink-0">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="px-5 py-2.5 rounded-full text-sm font-medium text-ink-700 hover:bg-sand/70 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-semibold px-6 py-2.5 rounded-full shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {editingId
                      ? 'Save Changes'
                      : form.status === 'published'
                      ? 'Publish Article'
                      : 'Save Draft'}
                  </span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All (${counts.total})` },
            { id: 'published', label: `Published (${counts.published})` },
            { id: 'draft', label: `Drafts (${counts.drafts})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-gold-gradient text-white shadow-xs'
                  : 'bg-white text-ink-700 border border-ink-900/10 hover:bg-sand/70 hover:border-sage-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles..."
            className="w-full pl-9 pr-3.5 py-2 rounded-full border border-ink-900/15 bg-white text-xs sm:text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
          />
        </div>
      </div>

      {/* Articles List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
          <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
          <span>Loading journal articles...</span>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-ink-900/10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-sage-700 mx-auto" />
          <h3 className="font-serif text-xl text-ink-900">
            {posts.length === 0 ? 'No articles written yet' : 'No matching articles'}
          </h3>
          <p className="text-sm text-ink-500">
            {posts.length === 0
              ? 'Publish helpful mental health guides to build trust with first-time visitors.'
              : 'Try adjusting your search or status filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPosts.map((post) => {
            const isPublished = post.status === 'published';
            const isBusy = busyId === post._id;
            const confirmingDelete = confirmDeleteId === post._id;

            return (
              <article
                key={post._id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-ink-900/10 hover:border-sage-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {post.coverImageUrl ? (
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      className="w-20 h-16 rounded-xl object-cover shrink-0 border border-ink-900/10 hidden sm:block"
                    />
                  ) : (
                    <div className="w-20 h-16 rounded-xl bg-gold-soft-gradient border border-sage-200/70 text-sage-700 hidden sm:flex items-center justify-center shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          isPublished
                            ? 'bg-sage-100 text-sage-800 border-sage-200'
                            : 'bg-sand text-ink-700 border-ink-900/15'
                        }`}
                      >
                        {isPublished ? 'Published' : 'Draft'}
                      </span>
                      {post.categoryTag && (
                        <span className="text-[11px] font-medium text-ink-600 bg-alabaster px-2 py-0.5 rounded-full border border-ink-900/10">
                          {post.categoryTag}
                        </span>
                      )}
                      <span className="text-[11px] text-ink-500">
                        {isPublished ? formatDate(post.publishedAt) : formatDate(post.updatedAt)}
                      </span>
                    </div>

                    <h3 className="font-serif text-lg text-ink-900 truncate">{post.title}</h3>
                    <div className="text-[11px] font-mono text-ink-500 truncate">
                      /blog/{post.slug}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isPublished && (
                    <Link
                      to={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-700 hover:text-ink-900 bg-alabaster hover:bg-sand px-3 py-1.5 rounded-full border border-ink-900/10"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleStatus(post)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sage-800 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-3 py-1.5 rounded-full cursor-pointer disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isPublished ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>{isPublished ? 'Unpublish' : 'Publish'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(post)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-700 hover:text-ink-900 bg-white hover:bg-sand/60 border border-ink-900/15 px-3 py-1.5 rounded-full cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {confirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(post)}
                        className="text-xs font-semibold text-white bg-terracotta-500 hover:opacity-90 px-3 py-1.5 rounded-full cursor-pointer disabled:opacity-60"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs font-medium text-ink-600 hover:text-ink-900 px-2 py-1.5 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(post._id)}
                      aria-label={`Delete ${post.title}`}
                      className="p-2 rounded-full text-terracotta-500 hover:bg-terracotta-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
