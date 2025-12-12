import { useEffect, useState } from "react";
import { departmentLabel, formatPeso } from "../../utils/bookUtils";
import {
  accentButton,
  ghostButton,
  mediaFrame,
  modalShell,
  mutedCard,
  overlayBackdrop,
  sectionGrid,
  sectionTitle,
  tintedEmerald,
  tintedRose,
  toastShell,
} from "./theme";

function BookDetailModal({
  book,
  onClose,
  onAddToCart,
  onAddToFavorites,
  isFavorite,
  openChat,
  onViewProfile,
  currentUser,
}) {
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(false), 2500);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const handleAddToCart = (book) => {
    onAddToCart(book);
    setToastMessage(`✨ "${book.title}" added to cart!`);
    setShowToast(true);
  };

  if (!book) return null;

  return (
    <div className={overlayBackdrop} onClick={onClose}>
      <div
        className={`${modalShell} relative`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100/80 px-8 py-6">
          <div>
            <p className={sectionTitle}>{departmentLabel(book.department)}</p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-900">
              {book.title}
            </h1>
            <p className="mt-1 text-base text-slate-500">
              {book.author ? `by ${book.author}` : "Author unavailable"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="grid gap-8 px-8 py-6 md:grid-cols-2">
          <div className="space-y-5">
            <div className={mediaFrame}>
              {book.image1Url ? (
                <img
                  src={book.image1Url}
                  alt={book.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-6xl text-slate-300">
                  📘
                </div>
              )}
            </div>

            {book.image2Url && (
              <div className={mediaFrame}>
                <img
                  src={book.image2Url}
                  alt={`${book.title} back cover`}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-6">
            <div
              className={`${tintedEmerald} p-5 shadow-inner shadow-emerald-900/5`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-emerald-600/70">
                    Asking Price
                  </p>
                  <p className="mt-3 text-4xl font-semibold text-emerald-700">
                    {formatPeso(book.askingPrice || book.estimatedValue)}
                  </p>
                </div>
                <span className="rounded-full border border-emerald-100/80 bg-white/80 px-3 py-1 text-xs font-semibold text-emerald-700">
                  In stock: {book.quantity}
                </span>
              </div>
              {book.estimatedValue &&
                book.estimatedValue !== book.askingPrice && (
                  <p className="mt-3 text-sm text-emerald-700/80">
                    Estimated retail value {formatPeso(book.estimatedValue)}
                  </p>
                )}
            </div>

            <div className={sectionGrid}>
              {book.isbn && (
                <div className={mutedCard}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">
                    ISBN
                  </p>
                  <p className="mt-2 font-mono text-sm text-slate-900">
                    {book.isbn}
                  </p>
                </div>
              )}

              <div className={mutedCard}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Condition
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-900 capitalize">
                  {book.condition}
                </p>
              </div>

              <div className={mutedCard}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Availability
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  {book.quantity
                    ? `${book.quantity} copies`
                    : "Check with seller"}
                </p>
              </div>
            </div>

            {book.sellerId && (
              <div className={`${tintedRose} p-4`}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-rose-500">
                  Seller
                </p>
                <p className="mt-1 text-sm font-semibold text-rose-900">
                  {book.sellerEmail || "Student Seller"}
                </p>
                <p className="text-xs text-rose-800/80">
                  Listed{" "}
                  {book.addedAt
                    ? new Date(book.addedAt).toLocaleDateString()
                    : "recently"}
                </p>
              </div>
            )}

            {book.description && (
              <div className={mutedCard}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Description
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {book.description}
                </p>
              </div>
            )}

            <div className="mt-auto space-y-3">
              {book.sellerId && book.sellerId !== currentUser?.uid && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewProfile(book.sellerId);
                  }}
                  className={`${accentButton} w-full justify-center bg-linear-to-r from-sky-500 to-emerald-500 shadow-sky-500/30`}
                >
                  <span className="text-lg">👤</span>
                  View Seller Profile
                </button>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className={`${ghostButton} flex-1 justify-center`}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleAddToCart(book)}
                  className={`${accentButton} flex-1 justify-center`}
                  disabled={book.quantity <= 0}
                >
                  {book.quantity > 0 ? "Add to Cart" : "Out of Stock"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {showToast && (
          <div className="pointer-events-none fixed bottom-6 left-6 right-6 z-60 flex justify-end">
            <div
              className={`${toastShell} pointer-events-auto flex w-full max-w-sm items-center gap-3 px-4 py-3`}
            >
              <span className="text-xl">🛒</span>
              <p className="text-sm font-medium">{toastMessage}</p>
              <button
                type="button"
                onClick={() => setShowToast(false)}
                className="text-white/70 transition hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default BookDetailModal;
