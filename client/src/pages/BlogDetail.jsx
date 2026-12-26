import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  Share2,
  Check,
  BookOpen,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';

function formatPublishedDate(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function estimateReadTime(text) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

// Pure React renderer (zero dangerouslySetInnerHTML) supporting ## headings, ### subheadings, bullet lists & paragraphs
function ArticleBody({ content }) {
  const blocks = useMemo(() => {
    if (!content || typeof content !== 'string') return [];
    return content
      .split(/\n\s*\n/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
  }, [content]);

  if (blocks.length === 0) {
    return (
      <p className="text-ink-500 italic">
        This article does not have body content yet.
      </p>
    );
  }

  return (
    <div className="space-y-6 text-base sm:text-[17px] text-ink-700 leading-[1.82]">
      {blocks.map((block, index) => {
        if (block.startsWith('### ')) {
          return (
            <h3
              key={index}
              className="font-serif text-xl sm:text-2xl text-ink-900 pt-3 leading-snug"
            >
              {block.slice(4).trim()}
            </h3>
          );
        }

        if (block.startsWith('## ')) {
          return (
            <h2
              key={index}
              className="font-serif text-2xl sm:text-3xl text-ink-900 pt-5 leading-snug"
            >
              {block.slice(3).trim()}
            </h2>
          );
        }

        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const isBulletList =
          lines.length > 0 && lines.every((l) => l.startsWith('- ') || l.startsWith('* '));

        if (isBulletList) {
          return (
            <ul key={index} className="space-y-2.5 pl-1">
              {lines.map((line, lineIdx) => (
                <li key={lineIdx} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-sage-600 mt-[0.72rem] shrink-0"
                  />
                  <span>{line.slice(2).trim()}</span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index} className="whitespace-pre-line">
            {block}
          </p>
        );
      })}
    </div>
  );
}

function CoverBanner({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <div className="rounded-3xl overflow-hidden border border-ink-900/10 shadow-sm bg-sand/40 aspect-[16/9]">
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

function RelatedThumb({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gold-soft-gradient flex items-center justify-center text-sage-700/80">
        <BookOpen className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
    />
  );
}

export default function BlogDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const loadArticle = async () => {
      setLoading(true);
      setNotFound(false);
      setError('');
      setPost(null);
      try {
        const [postRes, listRes] = await Promise.all([
          api.get(`/posts/${encodeURIComponent(slug)}`),
          api.get('/posts').catch(() => null),
        ]);
        if (!active) return;

        const fetchedPost = postRes.data?.data || postRes.data;
        if (!fetchedPost || !fetchedPost._id) {
          setNotFound(true);
          return;
        }
        setPost(fetchedPost);
        document.title = `${fetchedPost.title} — The Wellbeing`;

        const rawList = listRes?.data?.data || listRes?.data || [];
        if (Array.isArray(rawList)) {
          const others = rawList.filter((item) => item.slug !== fetchedPost.slug);
          // Prioritize posts sharing the same category tag
          const sameTag = others.filter(
            (item) =>
              fetchedPost.categoryTag && item.categoryTag === fetchedPost.categoryTag
          );
          const remaining = others.filter(
            (item) =>
              !fetchedPost.categoryTag || item.categoryTag !== fetchedPost.categoryTag
          );
          setRelatedPosts([...sameTag, ...remaining].slice(0, 3));
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setNotFound(true);
          document.title = 'Article Not Found — The Wellbeing';
        } else {
          setError(
            err.response?.data?.message || 'Unable to load this article right now.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadArticle();
    return () => {
      active = false;
    };
  }, [slug]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  if (loading) {
    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6 animate-pulse">
        <div className="h-4 w-32 bg-sand/80 rounded-full" />
        <div className="h-6 w-28 bg-sand/80 rounded-full" />
        <div className="h-12 w-full bg-sand/80 rounded-xl" />
        <div className="h-5 w-4/5 bg-sand/60 rounded-lg" />
        <div className="aspect-[16/9] bg-sand/70 rounded-3xl" />
        <div className="space-y-3 pt-4">
          <div className="h-4 w-full bg-sand/60 rounded-lg" />
          <div className="h-4 w-11/12 bg-sand/60 rounded-lg" />
          <div className="h-4 w-3/4 bg-sand/60 rounded-lg" />
        </div>
      </article>
    );
  }

  if (notFound) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-sage-50 border border-sage-200 text-sage-700 flex items-center justify-center mx-auto">
          <BookOpen className="w-5 h-5" />
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
          Article not found
        </h1>
        <p className="text-sm sm:text-base text-ink-600 leading-relaxed">
          This article may have been moved, unpublished, or the link might be incorrect.
        </p>
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-6 py-3 rounded-full shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Journal</span>
        </Link>
      </section>
    );
  }

  if (error) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900 text-left"
        >
          <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-sage-800 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Journal</span>
        </Link>
      </section>
    );
  }

  const readMins = estimateReadTime(post.content);

  return (
    <div className="bg-alabaster min-h-[75vh]">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        {/* Back Breadcrumb */}
        <div>
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-sage-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Journal</span>
          </Link>
        </div>

        {/* Article Header */}
        <motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {post.categoryTag && (
                <span className="bg-sage-100 text-sage-800 border border-sage-200 font-semibold px-3 py-1 rounded-full">
                  {post.categoryTag}
                </span>
              )}
              {post.publishedAt && (
                <span className="inline-flex items-center gap-1 text-ink-500">
                  <CalendarDays className="w-3.5 h-3.5 text-sage-700" />
                  {formatPublishedDate(post.publishedAt)}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-ink-500">
                <Clock className="w-3.5 h-3.5 text-sage-700" />
                {readMins} min read
              </span>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700 hover:text-ink-900 bg-white hover:bg-sand/70 border border-ink-900/15 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-sage-700" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-sage-700" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] text-ink-900 leading-[1.15] tracking-tight">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="text-base sm:text-lg text-ink-600 leading-relaxed">
              {post.excerpt}
            </p>
          )}
        </motion.header>

        {/* Cover Image */}
        <CoverBanner src={post.coverImageUrl} alt={post.title} />

        {/* Subtle Hairline Divider */}
        <div className="h-[1px] bg-gold-hairline" aria-hidden="true" />

        {/* Body Content */}
        <ArticleBody content={post.content} />

        {/* End-of-Article Support Card */}
        <section className="mt-12 rounded-3xl bg-gold-soft-gradient border border-sage-200/80 p-6 sm:p-8 space-y-4">
          <div className="space-y-1.5">
            <h2 className="font-serif text-2xl text-ink-900">
              Taking things one step at a time
            </h2>
            <p className="text-sm text-ink-700 leading-relaxed">
              If this resonated and you would like a calm, confidential space to talk things through, you can reserve an online or in-clinic session whenever you feel ready.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/book"
              className="inline-flex items-center gap-2 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-semibold px-6 py-2.5 rounded-full shadow-sm transition"
            >
              <span>Book a Session</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/services"
              className="bg-white hover:bg-sand text-ink-900 border border-ink-900/15 text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
            >
              Explore Services
            </Link>
          </div>

          <p className="text-[11px] text-ink-500 pt-2 border-t border-ink-900/5 leading-relaxed">
            This article is for general wellbeing awareness and does not replace professional care. If you are in immediate distress, please contact local emergency services or Tele-MANAS (24/7 Helpline: 14416).
          </p>
        </section>
      </article>

      {/* Related / More Articles */}
      {relatedPosts.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 pt-4 space-y-6">
          <div className="flex items-center justify-between gap-4 border-t border-ink-900/10 pt-10">
            <h2 className="font-serif text-2xl sm:text-3xl text-ink-900">
              More from the Journal
            </h2>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1 text-sm font-semibold text-sage-800 hover:underline shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((item) => (
              <Link
                key={item._id || item.slug}
                to={`/blog/${item.slug}`}
                className="group bg-white rounded-3xl border border-ink-900/10 hover:border-sage-200 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col"
              >
                <div className="h-44 overflow-hidden shrink-0">
                  <RelatedThumb src={item.coverImageUrl} alt={item.title} />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    {item.categoryTag && (
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-sage-800 bg-sage-50 border border-sage-200 px-2.5 py-0.5 rounded-full">
                        {item.categoryTag}
                      </span>
                    )}
                    <h3 className="font-serif text-lg text-ink-900 group-hover:text-sage-800 transition-colors line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sage-800 pt-2">
                    <span>Read article</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
