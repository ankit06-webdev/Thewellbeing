import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Pencil,
  Power,
  Trash2,
  RefreshCw,
  Video,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileText,
  Layers,
} from 'lucide-react';
import api from '../../services/api';

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EMPTY_FORM = {
  title: '',
  slug: '',
  description: '',
  durationMinutes: 50,
  priceINR: 1500,
  allowedModes: ['online', 'offline'],
  customQuestionnaire: [],
  isActive: true,
};

export default function AdminServicesTab() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const showNotice = (msg) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const fetchCategories = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await api.get('/categories/admin/all');
      const raw = res.data?.data || res.data || [];
      setCategories(Array.isArray(raw) ? raw : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load service categories.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await api.get('/categories/admin/all');
        if (!active) return;
        const raw = res.data?.data || res.data || [];
        setCategories(Array.isArray(raw) ? raw : []);
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load service categories.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const openCreateForm = () => {
    setEditingId(null);
    setSlugTouched(false);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (cat) => {
    setEditingId(cat._id);
    setSlugTouched(true);
    setForm({
      title: cat.title || '',
      slug: cat.slug || '',
      description: cat.description || '',
      durationMinutes: Number(cat.durationMinutes) || 50,
      priceINR: cat.priceINR !== undefined && cat.priceINR !== null ? Number(cat.priceINR) : 0,
      allowedModes:
        Array.isArray(cat.allowedModes) && cat.allowedModes.length > 0
          ? [...cat.allowedModes]
          : ['online', 'offline'],
      customQuestionnaire: Array.isArray(cat.customQuestionnaire)
        ? cat.customQuestionnaire.map((q) => ({
            questionText: q.questionText || '',
            isRequired: q.isRequired !== false,
          }))
        : [],
      isActive: cat.isActive !== false,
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

  const toggleMode = (mode) => {
    setForm((prev) => {
      const exists = prev.allowedModes.includes(mode);
      const next = exists
        ? prev.allowedModes.filter((m) => m !== mode)
        : [...prev.allowedModes, mode];
      return { ...prev, allowedModes: next };
    });
  };

  const addQuestion = () => {
    setForm((prev) => ({
      ...prev,
      customQuestionnaire: [
        ...prev.customQuestionnaire,
        { questionText: '', isRequired: true },
      ],
    }));
  };

  const updateQuestion = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      customQuestionnaire: prev.customQuestionnaire.map((q, idx) =>
        idx === index ? { ...q, ...patch } : q
      ),
    }));
  };

  const removeQuestion = (index) => {
    setForm((prev) => ({
      ...prev,
      customQuestionnaire: prev.customQuestionnaire.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const title = form.title.trim();
    const slug = slugify(form.slug || title);
    const description = form.description.trim();
    const durationMinutes = Number(form.durationMinutes);
    const priceINR = form.priceINR === '' ? NaN : Number(form.priceINR);

    if (!title || !slug || !description) {
      setFormError('Title, slug, and description are required.');
      return;
    }
    if (Number.isNaN(durationMinutes) || durationMinutes <= 0) {
      setFormError('Duration must be a positive number of minutes.');
      return;
    }
    if (Number.isNaN(priceINR) || priceINR < 0) {
      setFormError('Price must be 0 or a positive number.');
      return;
    }
    if (form.allowedModes.length === 0) {
      setFormError('Select at least one allowed session mode (Online or In-Clinic).');
      return;
    }

    const cleanedQuestions = form.customQuestionnaire
      .map((q) => ({
        questionText: q.questionText.trim(),
        isRequired: Boolean(q.isRequired),
      }))
      .filter((q) => q.questionText.length > 0);

    const payload = {
      title,
      slug,
      description,
      durationMinutes,
      priceINR,
      allowedModes: form.allowedModes,
      customQuestionnaire: cleanedQuestions,
      isActive: Boolean(form.isActive),
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/categories/${editingId}`, payload);
        const updated = res.data?.data || res.data;
        setCategories((prev) =>
          prev.map((c) => (c._id === editingId ? { ...c, ...updated } : c))
        );
        showNotice(`Updated "${title}".`);
      } else {
        const res = await api.post('/categories', payload);
        const created = res.data?.data || res.data;
        setCategories((prev) => [created, ...prev]);
        showNotice(`Created "${title}".`);
      }
      closeForm();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save service category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat) => {
    setTogglingId(cat._id);
    setError('');
    try {
      if (cat.isActive !== false) {
        const res = await api.delete(`/categories/${cat._id}`);
        const updated = res.data?.data || { ...cat, isActive: false };
        setCategories((prev) => prev.map((c) => (c._id === cat._id ? { ...c, ...updated } : c)));
        showNotice(`Deactivated "${cat.title}".`);
      } else {
        const res = await api.put(`/categories/${cat._id}`, { isActive: true });
        const updated = res.data?.data || { ...cat, isActive: true };
        setCategories((prev) => prev.map((c) => (c._id === cat._id ? { ...c, ...updated } : c)));
        showNotice(`Reactivated "${cat.title}".`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update service status.');
    } finally {
      setTogglingId(null);
    }
  };

  const activeCount = categories.filter((c) => c.isActive !== false).length;
  const inactiveCount = categories.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-ink-900/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-serif text-xl sm:text-2xl text-ink-900">Service Categories</h2>
          <p className="text-xs text-ink-500">
            {loading
              ? 'Loading services...'
              : `${activeCount} active · ${inactiveCount} inactive`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchCategories}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 bg-alabaster hover:bg-sand px-4 py-2 rounded-full border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-5 py-2 rounded-full transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Service</span>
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

      {/* Create / Edit Service Modal Popup */}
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
            aria-label={editingId ? 'Edit Service Category' : 'Add New Service Category'}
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
              <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-ink-900/10 bg-alabaster/60 shrink-0">
                <h3 className="font-serif text-xl sm:text-2xl text-ink-900">
                  {editingId ? 'Edit Service Category' : 'Add New Service Category'}
                </h3>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Close form"
                  className="p-2 rounded-full text-ink-500 hover:text-ink-900 hover:bg-sand/70 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="p-5 sm:p-7 overflow-y-auto space-y-6 flex-1">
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
                      placeholder="e.g., Individual Therapy"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Slug <span className="text-terracotta-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                      }}
                      placeholder="individual-therapy"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Description <span className="text-terracotta-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Briefly explain who this session helps and what clients can expect..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Duration (minutes) <span className="text-terracotta-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={10}
                      step={5}
                      required
                      value={form.durationMinutes}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, durationMinutes: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1">
                      Price in INR (0 for Free) <span className="text-terracotta-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      required
                      value={form.priceINR}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, priceINR: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                  </div>
                </div>

                {/* Allowed Modes & Active Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-ink-900/10">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-ink-700">Allowed Session Modes</div>
                    <div className="flex flex-wrap gap-3">
                      {[
                        { value: 'online', label: 'Online (Google Meet)', Icon: Video },
                        { value: 'offline', label: 'In-Clinic', Icon: MapPin },
                      ].map(({ value, label, Icon }) => {
                        const checked = form.allowedModes.includes(value);
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => toggleMode(value)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-sage-700 text-white border-sage-700'
                                : 'bg-alabaster text-ink-700 border-ink-900/15 hover:bg-sand'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2.5 text-sm font-medium text-ink-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                      }
                      className="w-4 h-4 accent-sage-700 rounded cursor-pointer"
                    />
                    <span>Visible to clients (Active)</span>
                  </label>
                </div>

                {/* Custom Intake Questionnaire Builder */}
                <div className="space-y-3 pt-4 border-t border-ink-900/10">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-ink-900">
                        Custom Intake Questionnaire
                      </div>
                      <p className="text-xs text-ink-500">
                        These questions appear in Step 3 of the booking wizard for this service.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sage-700 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-3 py-1.5 rounded-full cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Question</span>
                    </button>
                  </div>

                  {form.customQuestionnaire.length === 0 ? (
                    <p className="text-xs text-ink-500 bg-alabaster rounded-xl px-4 py-3 border border-ink-900/5">
                      No custom questions added. Clients will see a single optional note box.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {form.customQuestionnaire.map((q, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-alabaster/70 p-3 rounded-xl border border-ink-900/10"
                        >
                          <input
                            type="text"
                            value={q.questionText}
                            onChange={(e) =>
                              updateQuestion(idx, { questionText: e.target.value })
                            }
                            placeholder={`Question ${idx + 1} (e.g., How long have you felt this way?)`}
                            className="flex-1 px-3 py-2 rounded-lg border border-ink-900/15 bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                          />
                          <div className="flex items-center justify-between sm:justify-end gap-3">
                            <label className="inline-flex items-center gap-1.5 text-xs text-ink-700 cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={q.isRequired}
                                onChange={(e) =>
                                  updateQuestion(idx, { isRequired: e.target.checked })
                                }
                                className="accent-sage-700"
                              />
                              <span>Required</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => removeQuestion(idx)}
                              aria-label="Remove question"
                              className="p-1.5 rounded-lg text-terracotta-500 hover:bg-terracotta-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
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
                  className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white text-sm font-semibold px-6 py-2.5 rounded-full shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? 'Save Changes' : 'Create Service'}</span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Services List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
          <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
          <span>Loading service categories...</span>
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-ink-900/10 text-center space-y-3">
          <Layers className="w-8 h-8 text-sage-700 mx-auto" />
          <h3 className="font-serif text-xl text-ink-900">No services created yet</h3>
          <p className="text-sm text-ink-500">
            Add your first consultation service so clients can view pricing and book slots.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 bg-sage-700 text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Service</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {categories.map((cat) => {
            const isActive = cat.isActive !== false;
            const modes = Array.isArray(cat.allowedModes) ? cat.allowedModes : [];
            const qCount = Array.isArray(cat.customQuestionnaire)
              ? cat.customQuestionnaire.length
              : 0;
            const isFree = Number(cat.priceINR) === 0;

            return (
              <article
                key={cat._id}
                className={`rounded-3xl p-6 border shadow-xs flex flex-col justify-between gap-5 transition-colors ${
                  isActive
                    ? 'bg-white border-ink-900/10'
                    : 'bg-sand/40 border-ink-900/10 opacity-80'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        isActive
                          ? 'bg-sage-100 text-sage-800 border-sage-200'
                          : 'bg-sand text-ink-600 border-ink-900/10'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="font-serif text-xl text-ink-900">
                      {isFree ? 'Free' : `₹${Number(cat.priceINR).toLocaleString('en-IN')}`}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-xl text-ink-900">{cat.title}</h3>
                    <div className="text-[11px] font-mono text-ink-500 mt-0.5">/{cat.slug}</div>
                  </div>

                  <p className="text-xs sm:text-sm text-ink-700 leading-relaxed">
                    {cat.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
                    <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                      <Clock className="w-3 h-3 text-sage-700" />
                      {cat.durationMinutes || 50} mins
                    </span>
                    {modes.includes('online') && (
                      <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                        <Video className="w-3 h-3 text-sage-700" /> Online
                      </span>
                    )}
                    {modes.includes('offline') && (
                      <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                        <MapPin className="w-3 h-3 text-sage-700" /> In-Clinic
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                      <FileText className="w-3 h-3 text-sage-700" />
                      {qCount} {qCount === 1 ? 'question' : 'questions'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-ink-900/10">
                  <button
                    type="button"
                    onClick={() => openEditForm(cat)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-700 hover:text-sage-800 px-3.5 py-2 rounded-full bg-sage-50 hover:bg-sage-100 border border-sage-200 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={togglingId === cat._id}
                    onClick={() => handleToggleActive(cat)}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                      isActive
                        ? 'text-terracotta-500 bg-terracotta-500/5 hover:bg-terracotta-500/15 border-terracotta-500/25'
                        : 'text-sage-800 bg-sage-100 hover:bg-sage-200 border-sage-200'
                    }`}
                  >
                    {togglingId === cat._id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Power className="w-3.5 h-3.5" />
                    )}
                    <span>{isActive ? 'Deactivate' : 'Reactivate'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
