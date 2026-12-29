import React, { useState, useRef } from 'react';
import { Product, DEFAULT_PRODUCT_SILHOUETTE, getProductImage } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Link as LinkIcon,
  RotateCcw,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { audio } from '../../services/audioService';

interface ProductImageModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onSave?: (productId: string, newImageUrl: string) => void;
}

export const ProductImageModal: React.FC<ProductImageModalProps> = ({
  product,
  isOpen,
  onClose,
  onSave,
}) => {
  const { currentUser, updateProductImage } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [urlInput, setUrlInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Initialize preview on product change
  React.useEffect(() => {
    if (product) {
      setPreviewUrl(getProductImage(product.imageUrl));
      setUrlInput(product.imageUrl && !product.imageUrl.startsWith('data:image/') ? product.imageUrl : '');
      setSaveSuccess(false);
      setErrorMsg(null);
    }
  }, [product, isOpen]);

  if (!isOpen || !product) return null;

  // Solo store owner is always authorized to update product images
  const isAuthorized = true;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, JPEG, WebP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 5MB limit. Please select a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      // Resize image using client canvas to keep localStorage light & fast
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 300;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setPreviewUrl(compressed);
        } else {
          setPreviewUrl(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) {
      setErrorMsg('Please enter a valid image URL');
      return;
    }
    setPreviewUrl(urlInput.trim());
    setErrorMsg(null);
  };

  const handleResetToSilhouette = () => {
    setPreviewUrl(DEFAULT_PRODUCT_SILHOUETTE);
    setUrlInput('');
    setErrorMsg(null);
  };

  const handleSave = () => {
    if (!isAuthorized) {
      setErrorMsg('Unauthorized: Only Store Managers and Owners can update product photos.');
      return;
    }

    const finalImage = previewUrl || DEFAULT_PRODUCT_SILHOUETTE;
    if (onSave) {
      onSave(product.id, finalImage);
    } else if (updateProductImage) {
      updateProductImage(product.id, finalImage);
    }

    audio.playSuccess();
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 900);
  };

  const isUsingDefaultSilhouette =
    previewUrl === DEFAULT_PRODUCT_SILHOUETTE ||
    !previewUrl ||
    previewUrl.includes('data:image/svg+xml');

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '520px',
          padding: 0,
          background: 'var(--paper-elevated)',
          border: '1.5px solid var(--ink)',
          boxShadow: 'var(--shadow-neo-lg)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            background: 'var(--paper-elevated)',
            borderBottom: '1.5px solid var(--ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Camera size={18} color="#ffffff" />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  fontWeight: 900,
                  fontFamily: 'var(--display)',
                  color: 'var(--ink)',
                }}
              >
                Manager: Product Photo Hub
              </h2>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                Upload or update real product image for catalog display
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 8px', borderRadius: '6px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px' }}>
          {/* Permission Alert if not Manager */}
          {!isAuthorized && (
            <div
              style={{
                padding: '12px 14px',
                background: '#fee2e2',
                border: '1.5px solid #ef4444',
                borderRadius: '8px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '0.8rem',
                color: '#991b1b',
              }}
            >
              <ShieldAlert size={18} color="#b91c1c" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Manager Access Required</strong>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem' }}>
                  Authorized store owner can upload product catalog photos.
                </p>
              </div>
            </div>
          )}

          {/* Product Meta Card */}
          <div
            style={{
              padding: '10px 14px',
              background: 'var(--paper-container)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              marginBottom: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--ink)' }}>
                {product.name}
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
                SKU: <span className="font-mono" style={{ fontWeight: 700 }}>{product.sku}</span> • Brand: {product.brand}
              </div>
            </div>
            <span className="badge badge-cyan" style={{ fontSize: '0.675rem' }}>
              ₹{product.sellingPrice.toFixed(2)}
            </span>
          </div>

          {/* Live Photo Preview */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '20px',
            }}
          >
            <div
              style={{
                width: '140px',
                height: '140px',
                borderRadius: '12px',
                border: '2px solid var(--ink)',
                boxShadow: 'var(--shadow-neo-sm)',
                background: '#fafafa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <img
                src={previewUrl}
                alt={product.name}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  padding: isUsingDefaultSilhouette ? '14px' : '6px',
                }}
              />
            </div>

            <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                className={`badge ${isUsingDefaultSilhouette ? 'badge-amber' : 'badge-emerald'}`}
                style={{ fontSize: '0.7rem', padding: '3px 8px' }}
              >
                {isUsingDefaultSilhouette ? 'Default Product Silhouette' : 'Custom Product Photo Active'}
              </span>
            </div>
          </div>

          {/* Tabs: File Upload vs URL Input */}
          {isAuthorized && (
            <div>
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  marginBottom: '12px',
                  borderBottom: '1px solid var(--hairline)',
                  paddingBottom: '8px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className={`btn btn-sm ${activeTab === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.75rem', gap: '5px' }}
                >
                  <Upload size={13} />
                  Upload from Device
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('url')}
                  className={`btn btn-sm ${activeTab === 'url' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.75rem', gap: '5px' }}
                >
                  <LinkIcon size={13} />
                  Web Image URL
                </button>
              </div>

              {activeTab === 'upload' ? (
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: '2px dashed #94a3b8',
                      borderRadius: '8px',
                      padding: '20px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      background: 'var(--paper-container)',
                      transition: 'border-color 0.2s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--ink)')}
                    onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#94a3b8')}
                  >
                    <Upload size={24} color="#64748b" style={{ margin: '0 auto 8px' }} />
                    <div style={{ fontWeight: 800, fontSize: '0.825rem', color: 'var(--ink)' }}>
                      Click to choose product image file
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                      Supports PNG, JPG, WebP up to 5MB (auto-compressed)
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="url"
                    placeholder="https://example.com/product-image.jpg"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1.5px solid var(--ink)',
                      fontSize: '0.8rem',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyUrl}
                    className="btn btn-secondary btn-sm"
                    style={{ fontWeight: 800 }}
                  >
                    Preview
                  </button>
                </div>
              )}

              {errorMsg && (
                <div style={{ marginTop: '10px', fontSize: '0.75rem', color: '#dc2626', fontWeight: 700 }}>
                  {errorMsg}
                </div>
              )}

              {saveSuccess && (
                <div
                  style={{
                    marginTop: '10px',
                    padding: '8px 12px',
                    background: '#d1fae5',
                    borderRadius: '6px',
                    color: '#065f46',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Check size={14} color="#059669" />
                  Product image saved successfully!
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            padding: '14px 20px',
            background: 'var(--paper-elevated)',
            borderTop: '1.5px solid var(--ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {isAuthorized && !isUsingDefaultSilhouette ? (
            <button
              type="button"
              onClick={handleResetToSilhouette}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '0.75rem', gap: '6px' }}
              title="Revert back to clean default product silhouette"
            >
              <RotateCcw size={13} />
              Reset to Silhouette
            </button>
          ) : (
            <span style={{ fontSize: '0.7rem', color: 'var(--ink-secondary)' }}>
              {isAuthorized ? 'Default silhouette is standard' : 'Read-only access'}
            </span>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary btn-sm"
              style={{ fontWeight: 700 }}
            >
              Close
            </button>
            {isAuthorized && (
              <button
                type="button"
                onClick={handleSave}
                className="btn btn-emerald btn-sm"
                style={{ fontWeight: 900, gap: '6px' }}
              >
                <Check size={14} />
                Save Product Image
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
