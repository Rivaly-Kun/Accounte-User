import {
  accentButton,
  modalShell,
  overlayBackdrop,
  sectionTitle,
} from "../theme";

function AddBookModal({
  isOpen,
  onClose,
  newBook,
  setNewBook,
  onSubmit,
  frontImage,
  setFrontImage,
  backImage,
  setBackImage,
  uploadingImages,
}) {
  if (!isOpen) return null;

  const updateField = (field, value) => {
    setNewBook({ ...newBook, [field]: value });
  };

  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-500 mb-2";
  const inputClass =
    "w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100/80";
  const uploadClass =
    "flex flex-col items-center justify-center w-full h-36 rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 text-slate-500 transition hover:border-emerald-400 hover:bg-white";

  return (
    <div className={overlayBackdrop} onClick={onClose}>
      <div
        className={`${modalShell} max-w-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-4 rounded-t-4xl bg-linear-to-r from-emerald-600 to-sky-500 px-6 py-5 text-white shadow-inner shadow-emerald-900/20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.5em] text-white/70">
              Marketplace
            </p>
            <h2 className="text-2xl font-semibold">Sell Your Book</h2>
            <p className="text-sm text-white/80">
              List your book for fellow learners
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 px-6 py-6">
          <div>
            <label className={labelClass}>Book Title *</label>
            <input
              type="text"
              value={newBook.title}
              onChange={(e) => updateField("title", e.target.value)}
              required
              placeholder="Enter book title"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Author</label>
            <input
              type="text"
              value={newBook.author}
              onChange={(e) => updateField("author", e.target.value)}
              placeholder="Author name"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>ISBN</label>
            <input
              type="text"
              value={newBook.isbn}
              onChange={(e) => updateField("isbn", e.target.value)}
              placeholder="ISBN number"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Department *</label>
            <select
              value={newBook.department}
              onChange={(e) => updateField("department", e.target.value)}
              className={`${inputClass} appearance-none`}
            >
              <option value="GENED">General Education</option>
              <option value="COAB">Accountancy and Business</option>
              <option value="CICTE">Education</option>
              <option value="CONAHS">
                College of Nursing and Allied Health Sciences
              </option>
              <option value="CHM">Hospitality Management</option>
              <option value="POLSCI">Political Science and Governance</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Condition *</label>
            <select
              value={newBook.condition}
              onChange={(e) => updateField("condition", e.target.value)}
              className={`${inputClass} appearance-none`}
            >
              <option value="pre-owned">Pre-owned</option>
              <option value="like-new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Asking Price (₱) *</label>
            <input
              type="number"
              value={newBook.askingPrice}
              onChange={(e) => updateField("askingPrice", e.target.value)}
              required
              min="0"
              placeholder="2990"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Estimated Market Value (₱)</label>
            <input
              type="number"
              value={newBook.estimatedValue}
              onChange={(e) => updateField("estimatedValue", e.target.value)}
              min="0"
              placeholder="360"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Quantity *</label>
            <input
              type="number"
              value={newBook.quantity}
              onChange={(e) => updateField("quantity", e.target.value)}
              required
              min="1"
              placeholder="1"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <textarea
              value={newBook.description}
              onChange={(e) => updateField("description", e.target.value)}
              rows="4"
              placeholder="Describe the book's condition, markings, etc."
              className={`${inputClass} resize-none`}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Front Cover *</label>
              <div className="relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFrontImage(e.target.files[0])}
                  className="hidden"
                  id="frontImageInput"
                />
                <label
                  htmlFor="frontImageInput"
                  className={`${uploadClass} cursor-pointer`}
                >
                  {frontImage ? (
                    <div className="text-center p-2">
                      <p className="text-xs text-slate-600 truncate">
                        {frontImage.name}
                      </p>
                      <p className="text-xs text-emerald-600 mt-1">
                        ✓ Selected
                      </p>
                    </div>
                  ) : (
                    <>
                      <span className="text-3xl mb-2">📷</span>
                      <span className="text-xs text-gray-500">
                        Click to upload
                      </span>
                    </>
                  )}
                </label>
              </div>
            </div>

            <div>
              <label className={labelClass}>Back Cover *</label>
              <div className="relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setBackImage(e.target.files[0])}
                  className="hidden"
                  id="backImageInput"
                />
                <label
                  htmlFor="backImageInput"
                  className={`${uploadClass} cursor-pointer`}
                >
                  {backImage ? (
                    <div className="text-center p-2">
                      <p className="text-xs text-slate-600 truncate">
                        {backImage.name}
                      </p>
                      <p className="text-xs text-emerald-600 mt-1">
                        ✓ Selected
                      </p>
                    </div>
                  ) : (
                    <>
                      <span className="text-3xl mb-2">📷</span>
                      <span className="text-xs text-gray-500">
                        Click to upload
                      </span>
                    </>
                  )}
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={uploadingImages}
            className={`${accentButton} w-full justify-center text-base disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {uploadingImages ? "Uploading..." : "List Book for Sale"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddBookModal;
