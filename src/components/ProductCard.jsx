import { Calculator, CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import { getAeroconDiscountLabel, getDiscountedUnitPrice, getMarketUnitPrice, money } from '../data.js';

const FALLBACK_IMAGES = {
  'Aerocon Panels': '/product-images/aerocon-sandwich-panel.jpeg',
  'Bison Boards': '/product-images/cement-fiber-board-main.png',
  'Roofing Sheets': '/product-images/material-3.jpg',
  'Elevation Planks': '/product-images/material-4.jpg',
};

export default function ProductCard({
  product,
  onAdd,
  onPay,
  onOrderRequest,
  onEstimate,
  onEdit,
  onDelete,
  onOpen,
  openHref,
  cardTitle,
  variantActions = false,
  hideCategory = false,
  sizeCard = false,
  showPricePerSqFt = false,
}) {
  const priceAvailable = product.priceAvailable !== false;
  const priceLabel = getAeroconDiscountLabel(product);
  const databaseProductUnavailable = product.databaseProductAvailable === false
    || product.databaseProductActive === false;
  const title = cardTitle || product.name;
  const marketUnitPrice = getMarketUnitPrice(product);
  const discountedUnitPrice = getDiscountedUnitPrice(product);
  const image = product.image
    || FALLBACK_IMAGES[product.category]
    || '/product-images/aerocon-sandwich-panel.jpeg';

  return (
    <article className={`product-card${sizeCard ? ' aerocon-size-card' : ''}`}>
      {onOpen && (
        <a
          className="product-card-link"
          href={openHref}
          onClick={(event) => {
            event.preventDefault();
            onOpen();
          }}
        >
          <span className="sr-only">View {product.name}</span>
        </a>
      )}
      <div className="product-art">
        {sizeCard && (
          <span
            className="product-art-backdrop"
            style={{ backgroundImage: `url("${image}")` }}
            aria-hidden="true"
          />
        )}
        <img className={sizeCard ? 'product-art-size-image' : undefined} src={image} alt={product.name} loading="lazy" />
      </div>
      <div className="product-content">
        <div className="product-title-row">
          <h3>{title}</h3>
          {(onEdit || onDelete) && (
            <div className="product-tools">
              {onEdit && (
                <button type="button" className="quiet-button" aria-label={`Edit ${product.name}`} onClick={() => onEdit(product)}>
                  <Pencil size={15} />
                </button>
              )}
              {onDelete && (
                <button type="button" className="quiet-button" aria-label={`Remove ${product.name}`} onClick={() => onDelete(product)}>
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          )}
        </div>
        <p>{product.description}</p>
        {variantActions && product.thickness && <div className="product-thickness">Thickness: {product.thickness}</div>}
        {!(variantActions && !product.dimensions && product.thickness && product.spec?.trim().toLowerCase() === `${product.thickness} thickness`.toLowerCase()) && (
          <div className="product-spec">
            {sizeCard ? (
              <>
                <strong className="aerocon-size-highlight">{product.thickness} Thickness</strong>
                {' · '}
                <strong className="aerocon-size-highlight">{product.dimensions}</strong>
                {' · '}{product.coverage} sq ft / piece
              </>
            ) : product.dimensions
              ? `Dimensions: ${product.dimensions} · Area: ${product.coverage} SFT`
              : `${product.spec}${priceAvailable && product.coverage ? ` · ${product.coverage} sq ft / piece` : ''}`}
          </div>
        )}
        <div className="product-footer">
          <div className="price">
            {priceAvailable
              ? variantActions
                ? showPricePerSqFt
                  ? (
                    <>
                      <small>{priceLabel}</small>
                      <span className="discounted-price">{money(discountedUnitPrice)}<span>/unit</span></span>
                      <span className="old-price">M.R.P. <del>{money(marketUnitPrice)}</del></span>
                    </>
                  )
                  : (
                    <>
                      <small>{priceLabel}</small>
                      <span className="discounted-price">{money(discountedUnitPrice)}<span>/unit</span></span>
                      <span className="old-price">M.R.P. <del>{money(marketUnitPrice)}</del></span>
                    </>
                  )
                : (
                  <>
                    <small>{priceLabel}</small>
                    <span className="discounted-price">{money(discountedUnitPrice)}<span>/unit</span></span>
                    <span className="old-price">M.R.P. <del>{money(marketUnitPrice)}</del></span>
                  </>
                )
              : <><small>Unit Price</small><span className="price-unavailable">Request price</span></>}
          </div>
          <div className="product-actions">
            <button type="button" className="button button-soft button-small" disabled={databaseProductUnavailable} onClick={() => onAdd(product)}>
              <Plus size={16} /> Add
            </button>
            <button type="button" className="button button-pay button-small" disabled={databaseProductUnavailable || !priceAvailable} onClick={() => onPay(product)}>
              <CreditCard size={14} /> Pay
            </button>
            <button type="button" className="button button-primary button-small" disabled={databaseProductUnavailable} onClick={() => onOrderRequest(product)}>
              Order
            </button>
          </div>
        </div>
        {(!variantActions || product.coverage) && onEstimate && <button type="button" className="product-estimate" onClick={() => onEstimate(product)}>
          <Calculator size={15} /> Calculate by Room Size (Sq Ft)
        </button>}
      </div>
    </article>
  );
}