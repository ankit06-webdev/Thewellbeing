import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  BookOpen,
  ArrowRight,
  CalendarDays,
  AlertCircle,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import api from '../services/api';

function formatPublishedDate(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function ArticleCover({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-gold-soft-gradient flex items-center justify-center border border-sage-200/50 ${className}`}
      >
        <div className="flex flex-col items-center gap-2 text-sage-700/80">
          <div className="w-12 h-12 rounded-2xl bg-white/80 border border-sage-200 flex items-center justify-center shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
            The Wellbeing
          </span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

const easeCalm = [0.22, 1, 0.36, 1];

export default function Blog() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    document.title = 'Journal — The Wellbeing';
  }, []);

  const fetchPosts = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await api.get('/posts');
      const raw = res.data?.data || res.data || [];
      setPosts(Array.isArray(raw) ? raw : []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load journal articles right now.'
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await api.get('/posts');
        if (!active) return;
        const raw = res.data?.data || res.data || [];
        setPosts(Array.isArray(raw) ? raw : []);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || 'Unable to load journal articles right now.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const availableTags = useMemo(() => {
    const unique = new Set();
    posts.forEach((p) => {
      if (p.categoryTag && p.categoryTag.trim()) {
        unique.add(p.categoryTag.trim());
      }
    });
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (selectedTag !== 'All' && (post.categoryTag || '').trim() !== selectedTag) {
        return false;
      }
      if (!q) return true;
      return (
        post.title?.toLowerCase().includes(q) ||
        post.excerpt?.toLowerCase().includes(q) ||
        post.categoryTag?.toLowerCase().includes(q)
      );
    });
  }, [posts, selectedTag, searchQuery]);

  const isDefaultView = selectedTag === 'All' && searchQuery.trim() === '';
  const featuredPost = isDefaultView && filteredPosts.length > 0 ? filteredPosts[0] : null;
  const gridPosts = featuredPost ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div className="bg-alabaster min-h-[75vh]">
      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden bg-gold-soft-gradient border-b border-sage-200/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-sage-200/30 blur-3xl"
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 text-center space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: easeCalm }}
            className="inline-flex items-center gap-1.5 bg-white/85 border border-sage-200/80 text-sage-800 text-xs font-semibold uppercase tracking-[0.16em] px-4 py-1.5 rounded-full shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-sage-700" />
            <span>The Wellbeing Journal</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05, ease: easeCalm }}
            className="font-serif text-3xl sm:text-5xl text-ink-900 leading-[1.14] tracking-tight max-w-3xl mx-auto"
          >
            Thoughtful reading for calmer days and clearer minds.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: easeCalm }}
            className="text-sm sm:text-base text-ink-700 max-w-2xl mx-auto leading-relaxed"
          >
            Evidence-based reflections, grounding practices, and gentle guidance written to support your emotional wellbeing between sessions—or before you take the first step.
          </motion.p>
        </div>
        <div className="h-[1.5px] bg-gold-hairline" aria-hidden="true" />
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        {/* Search & Category Tag Filter Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.18, ease: easeCalm }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {availableTags.map((tag) => {
              const isActive = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-gold-gradient text-white shadow-xs'
                      : 'bg-white text-ink-700 border border-ink-900/10 hover:bg-sand/70 hover:border-sage-200'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles..."
              aria-label="Search journal articles"
              className="w-full pl-10 pr-9 py-2.5 rounded-full border border-ink-900/15 bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500 hover:text-ink-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </motion.div>

        {/* Error Banner */}
        {error && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchPosts}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-900 bg-white hover:bg-sand px-4 py-2 rounded-full border border-ink-900/15 cursor-pointer shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Try Again</span>
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-8">
            <div className="rounded-3xl bg-white border border-ink-900/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-pulse">
              <div className="lg:col-span-6 h-64 lg:h-80 bg-sand/70" />
              <div className="lg:col-span-6 p-8 space-y-4 flex flex-col justify-center">
                <div className="h-5 w-24 bg-sand/80 rounded-full" />
                <div className="h-8 w-4/5 bg-sand/80 rounded-xl" />
                <div className="h-4 w-full bg-sand/60 rounded-lg" />
                <div className="h-4 w-2/3 bg-sand/60 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-3xl bg-white border border-ink-900/10 overflow-hidden animate-pulse"
                >
                  <div className="h-48 bg-sand/70" />
                  <div className="p-6 space-y-3">
                    <div className="h-4 w-20 bg-sand/80 rounded-full" />
                    <div className="h-6 w-5/6 bg-sand/80 rounded-lg" />
                    <div className="h-3.5 w-full bg-sand/60 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : filteredPosts.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-3xl p-10 sm:p-14 border border-ink-900/10 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-sage-50 border border-sage-200 text-sage-700 flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-serif text-2xl text-ink-900">
                {posts.length === 0 ? 'New articles are on the way' : 'No matching articles found'}
              </h2>
              <p className="text-sm text-ink-500 leading-relaxed">
                {posts.length === 0
                  ? 'We are preparing calm, practical mental health guides. In the meantime, feel free to explore our therapy services or book a consultation.'
                  : 'Try clearing your search or choosing another topic tag.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {posts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag('All');
                    setSearchQuery('');
                  }}
                  className="bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-6 py-2.5 rounded-full cursor-pointer shadow-xs"
                >
                  Reset Filters
                </button>
              ) : (
                <>
                  <Link
                    to="/services"
                    className="bg-white hover:bg-sand text-ink-900 border border-ink-900/15 text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
                  >
                    Explore Services
                  </Link>
                  <Link
                    to="/book"
                    className="bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-6 py-2.5 rounded-full transition shadow-xs"
                  >
                    Book a Session
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Featured Latest Article */}
            {featuredPost && (
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: easeCalm }}
                className="group bg-white rounded-3xl border border-ink-900/10 hover:border-sage-200 shadow-xs hover:shadow-lg transition-all overflow-hidden grid grid-cols-1 lg:grid-cols-12"
              >
                <Link
                  to={`/blog/${featuredPost.slug}`}
                  className="lg:col-span-6 overflow-hidden block relative min-h-[16rem] lg:min-h-[22rem]"
                >
                  <ArticleCover
                    src={featuredPost.coverImageUrl}
                    alt={featuredPost.title}
                    className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </Link>

                <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="bg-sage-100 text-sage-800 border border-sage-200/80 font-semibold px-3 py-1 rounded-full">
                      Latest Guide
                    </span>
                    {featuredPost.categoryTag && (
                      <span className="bg-alabaster text-ink-700 border border-ink-900/10 font-medium px-3 py-1 rounded-full">
                        {featuredPost.categoryTag}
                      </span>
                    )}
                    {featuredPost.publishedAt && (
                      <span className="inline-flex items-center gap-1 text-ink-500">
                        <CalendarDays className="w-3.5 h-3.5 text-sage-700" />
                        {formatPublishedDate(featuredPost.publishedAt)}
                      </span>
                    )}
                  </div>

                  <Link to={`/blog/${featuredPost.slug}`} className="block space-y-3">
                    <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-ink-900 group-hover:text-sage-800 transition-colors leading-tight">
                      {featuredPost.title}
                    </h2>
                    {featuredPost.excerpt && (
                      <p className="text-sm sm:text-base text-ink-700 leading-relaxed line-clamp-3">
                        {featuredPost.excerpt}
                      </p>
                    )}
                  </Link>

                  <div className="pt-2">
                    <Link
                      to={`/blog/${featuredPost.slug}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-sage-800 hover:text-sage-700 group/cta"
                    >
                      <span>Read full article</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover/cta:translate-x-1" />
                    </Link>
                  </div>
                </div>
              </motion.article>
            )}

            {/* Articles Grid */}
            {gridPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {gridPosts.map((post, index) => (
                  <motion.article
                    key={post._id || post.slug}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.45,
                      delay: Math.min(index * 0.05, 0.2),
                      ease: easeCalm,
                    }}
                    className="group bg-white rounded-3xl border border-ink-900/10 hover:border-sage-200 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col"
                  >
                    <Link
                      to={`/blog/${post.slug}`}
                      className="block h-52 overflow-hidden shrink-0"
                    >
                      <ArticleCover
                        src={post.coverImageUrl}
                        alt={post.title}
                        className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    </Link>

                    <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {post.categoryTag && (
                            <span className="bg-sage-50 text-sage-800 border border-sage-200/80 font-semibold px-2.5 py-0.5 rounded-full">
                              {post.categoryTag}
                            </span>
                          )}
                          {post.publishedAt && (
                            <span className="text-ink-500">
                              {formatPublishedDate(post.publishedAt)}
                            </span>
                          )}
                        </div>

                        <Link to={`/blog/${post.slug}`} className="block space-y-2">
                          <h3 className="font-serif text-xl text-ink-900 group-hover:text-sage-800 transition-colors leading-snug line-clamp-2">
                            {post.title}
                          </h3>
                          {post.excerpt && (
                            <p className="text-xs sm:text-sm text-ink-600 leading-relaxed line-clamp-3">
                              {post.excerpt}
                            </p>
                          )}
                        </Link>
                      </div>

                      <div className="pt-3 border-t border-ink-900/5">
                        <Link
                          to={`/blog/${post.slug}`}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sage-800 hover:text-sage-700 group/link"
                        >
                          <span>Read article</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover/link:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Calm Consultation CTA Banner */}
        <section className="rounded-3xl bg-gold-soft-gradient border border-sage-200/80 p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-serif text-2xl sm:text-3xl text-ink-900">
              Prefer speaking with someone directly?
            </h2>
            <p className="text-sm text-ink-700 leading-relaxed">
              Book a confidential 1-on-1 online session via Google Meet or meet in person at our clinic—entirely at your pace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/services"
              className="px-5 py-2.5 rounded-full text-sm font-medium text-ink-900 bg-white hover:bg-sand border border-ink-900/15 transition-colors"
            >
              View Fees
            </Link>
            <Link
              to="/book"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold text-white bg-gold-gradient bg-gold-gradient-hover transition shadow-sm"
            >
              <span>Book a Session</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
