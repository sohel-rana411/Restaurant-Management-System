import { Link } from 'react-router-dom';
import Icon from './Icon';
import { money } from '../lib/format';
import { mediaUrl } from '../lib/api';

export default function FoodCard({ food, adding = false, onAdd }) {
  const image = mediaUrl(food.images?.[0]?.image);
  const available = food.is_available;
  const detailPath = `/menu/${food.id}`;

  return (
    <article className={`food-card${available ? '' : ' is-unavailable'}`}>
      <Link to={detailPath} className="food-media" aria-label={`View ${food.name}`}>
        <div className="food-placeholder" aria-hidden="true">
          <Icon name="utensils" size={34} strokeWidth={1.6} />
        </div>
        {image && (
          <img
            src={
              image.startsWith("http")
                ? image
                : `${import.meta.env.VITE_MEDIA_URL}${image}`
            }
            alt="Food"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
        {!available && <span className="sold-out">Sold out</span>}
      </Link>

      <div className="food-body">
        <span className="tag">{food.category_name}</span>
        <h3 className="food-name"><Link to={detailPath}>{food.name}</Link></h3>
        <p className="food-desc">{food.description}</p>

        <div className="food-footer">
          <span className="price">{money(food.price)}</span>
          {onAdd && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={adding || !available}
              onClick={() => onAdd(food)}
            >
              {adding ? 'Adding…' : available ? (
                <>
                  <Icon name="plus" size={15} strokeWidth={2.4} />
                  Add
                </>
              ) : 'Unavailable'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
