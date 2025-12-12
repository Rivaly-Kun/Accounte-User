import { formatPeso } from "../../../utils/bookUtils";
import {
  accentButton,
  modalShell,
  mutedCard,
  overlayBackdrop,
  sectionTitle,
} from "../theme";

function FavoritesModal({ isOpen, favorites, onClose, onSelectBook }) {
  if (!isOpen) return null;

  const favoritesLabel = `${favorites.length} ${
    favorites.length === 1 ? "favorite" : "favorites"
  }`;

  return (
    <div className={overlayBackdrop} onClick={onClose}>
      <div
        className={`${modalShell} max-w-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-4 rounded-t-4xl bg-linear-to-r from-rose-500 to-sky-500 px-6 py-5 text-white shadow-inner shadow-rose-900/20">
          <div>
            <p className={sectionTitle}>Wishlist</p>
            <h2 className="text-2xl font-semibold text-white">Saved Books</h2>
            <p className="text-sm text-white/80">{favoritesLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        {favorites.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center text-slate-500">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-3xl">
              ❤️
            </div>
            <p className="text-lg font-semibold text-slate-900">
              Your wishlist is empty
            </p>
            <p className="text-sm text-slate-500">
              Start adding books you love.
            </p>
          </div>
        ) : (
          <div className="space-y-4 px-6 py-6">
            {favorites.map((item) => (
              <div
                key={item.id}
                className={`${mutedCard} flex gap-4 border-slate-100/60 bg-white/95 p-4 shadow-sm shadow-slate-900/5 hover:border-rose-200`}
              >
                {item.image1Url ? (
                  <img
                    src={item.image1Url}
                    alt={item.title}
                    className="w-20 h-28 object-cover rounded-xl"
                  />
                ) : (
                  <div className="flex h-28 w-20 items-center justify-center rounded-2xl bg-linear-to-br from-rose-50 via-white to-sky-50 text-3xl text-slate-400">
                    📘
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {item.author || "Unknown author"}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-rose-600">
                    {formatPeso(item.askingPrice || item.estimatedValue)}
                  </p>
                </div>
                <button
                  onClick={() => onSelectBook(item)}
                  className={`${accentButton} h-fit px-5 py-2 text-sm`}
                >
                  View
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default FavoritesModal;
