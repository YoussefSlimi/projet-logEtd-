import { useState } from 'react';
import './App.css';

// Images haute résolution (libres de droits Unsplash)
const HERO_EXTERIOR_IMG =
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85';

const INTERIOR_PHOTOS = [
  {
    id: 1,
    label: 'Living Room',
    src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 2,
    label: 'Dining Room',
    src: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 3,
    label: 'Master Bedroom',
    src: 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1000&q=80',
  },
];

const RENTAL_PROPERTIES = [
  {
    id: 1,
    title: 'Villa Rimberio Signature',
    location: 'Quartier Résidentiel Nord',
    category: 'Villa',
    price: 240,
    period: 'nuit',
    specs: '4 Chambres • Piscine • Garage',
    image: HERO_EXTERIOR_IMG,
  },
  {
    id: 2,
    title: 'Maison Moderne Horizon',
    location: 'Bord de Lac, Zone Calme',
    category: 'Famille',
    price: 185,
    period: 'nuit',
    specs: '3 Chambres • Jardin • Terrace',
    image:
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 3,
    title: 'Pavillon Élite Lumière',
    location: 'Centre-Ville Premium',
    category: 'Luxe',
    price: 310,
    period: 'nuit',
    specs: '5 Chambres • Cuisine Équipée • Wi-Fi',
    image:
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
  },
];

/* Logo géométrique Rimberio Property */
function RimberioLogo() {
  return (
    <svg width="48" height="48" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M36 6L12 30L24 30L48 6H36Z" fill="#E5E5E5" />
      <path d="M12 30L36 54H48L24 30H12Z" fill="#CFCFCF" />
      <path d="M28 24L44 14L44 28L28 38V24Z" fill="#B5B5B5" />
    </svg>
  );
}

/* Icônes dorées Property Features */
function DiningIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="17" y="8" width="14" height="10" rx="1" />
      <path d="M21 15l3-3 3 3" />
      <path d="M14 25h20M24 25v14M19 39h10" />
      <path d="M8 22v17M8 31h6v8M14 31v8" />
      <path d="M40 22v17M40 31h-6v8M34 31v8" />
    </svg>
  );
}

function KitchenIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="8" y="8" width="14" height="12" />
      <path d="M15 8v12M26 12h14l-2 6H28l-2-6zM33 8v4" />
      <rect x="8" y="24" width="32" height="16" />
      <path d="M22 24v16M27 29h8v7h-8z" />
      <circle cx="14" cy="29" r="1.2" fill="currentColor" />
    </svg>
  );
}

function LivingIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="17" y="7" width="14" height="10" rx="1" />
      <path d="M19 15l4-4 3 3 3-2" />
      <path d="M12 29v-4a3 3 0 013-3h18a3 3 0 013 3v4" />
      <path d="M9 29h30a2 2 0 012 2v7H7v-7a2 2 0 012-2z" />
      <path d="M11 38v3M37 38v3" />
    </svg>
  );
}

function BedroomIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M11 22V14a3 3 0 013-3h20a3 3 0 013 3v8" />
      <rect x="14" y="16" width="8" height="5" rx="1" />
      <rect x="26" y="16" width="8" height="5" rx="1" />
      <rect x="7" y="24" width="34" height="12" rx="2" />
      <path d="M7 30h34M10 36v4M38 36v4" />
    </svg>
  );
}

export default function App() {
  const [selectedFilter, setSelectedFilter] = useState('Tous');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState('Villa Rimberio Signature');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    checkIn: '',
    checkOut: '',
    guests: '4',
  });

  const categories = ['Tous', 'Villa', 'Famille', 'Luxe'];

  const filteredProperties =
    selectedFilter === 'Tous'
      ? RENTAL_PROPERTIES
      : RENTAL_PROPERTIES.filter((item) => item.category === selectedFilter);

  const openBookingFor = (houseName) => {
    setSelectedHouse(houseName);
    setBookingConfirmed(false);
    setBookingModalOpen(true);
  };

  const handleBookingSubmit = (e) => {
    e.preventDefault();
    setBookingConfirmed(true);
  };

  return (
    <div className="app-container">
      {/* Barre de navigation supérieure */}
      <header className="navbar">
        <a href="#top" className="brand-logo">
          <RimberioLogo />
          <div className="brand-text">
            <span className="brand-title">Rimberio</span>
            <span className="brand-subtitle">Property</span>
          </div>
        </a>

        <nav className="nav-links">
          <a href="#features">Équipements</a>
          <a href="#listings">Maisons à louer</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      {/* HERO SECTION — Design fidèle au document */}
      <section id="top" className="hero-wrapper marble-surface">
        {/* Image extérieure de la maison */}
        <div
          className="hero-exterior"
          style={{ backgroundImage: `url(${HERO_EXTERIOR_IMG})` }}
        />

        {/* Fond marbre avec découpe diagonale */}
        <div className="hero-diagonal-body marble-surface" />

        {/* Grille de contenu principale */}
        <div className="hero-content-grid">
          {/* Colonne gauche */}
          <div className="hero-left">
            <div className="hero-price-badge">À louer • 240€ / nuit</div>

            <h1 className="hero-title">
              <span>HOUSE</span>
              <span>FOR</span>
              <span>RENT</span>
            </h1>

            <p className="hero-description">
              Modern house for rent, spacious design, prime location, perfect for
              families seeking comfort and style.
            </p>

            {/* Property Features */}
            <div id="features">
              <h2 className="features-heading">Property Features</h2>
              <div className="features-row">
                <div className="feature-item">
                  <DiningIcon />
                  <span className="feature-label">Dining Room</span>
                </div>
                <div className="feature-item">
                  <KitchenIcon />
                  <span className="feature-label">Kitchen</span>
                </div>
                <div className="feature-item">
                  <LivingIcon />
                  <span className="feature-label">Living Room</span>
                </div>
                <div className="feature-item">
                  <BedroomIcon />
                  <span className="feature-label">Bedroom</span>
                </div>
              </div>
            </div>
          </div>

          {/* Colonne droite : 3 photos intérieures inclinées et encadrées d'or */}
          <div className="hero-right-gallery">
            {INTERIOR_PHOTOS.map((photo) => (
              <div
                key={photo.id}
                className="tilted-photo-card"
                onClick={() => setLightboxPhoto(photo)}
                title={`Agrandir : ${photo.label}`}
              >
                <img src={photo.src} alt={photo.label} />
                <span className="photo-caption">{photo.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Barre inférieure CTA + Contact Us */}
        <div id="contact" className="hero-footer-bar">
          <button
            className="btn-book-now"
            onClick={() => openBookingFor('Villa Rimberio Signature')}
          >
            BOOK NOW
          </button>

          <div className="contact-strip">
            <span className="contact-title">Contact Us</span>

            <a href="tel:+123456789" className="contact-item">
              <span className="contact-icon-circle">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.24c1.12.37 2.33.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1C10.6 21 3 13.4 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.27.2 2.48.57 3.6a1 1 0 01-.25 1l-2.22 2.2z" />
                </svg>
              </span>
              +123-456-789
            </a>

            <a href="mailto:hello@reallygreatsite.com" className="contact-item">
              <span className="contact-icon-circle">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2zm8 7l8-5H4l8 5zm0 2L4 8v10h16V8l-8 5z" />
                </svg>
              </span>
              hello@reallygreatsite.com
            </a>
          </div>
        </div>

        <div className="gold-bottom-accent" />
      </section>

      {/* SECTION CATALOGUE DES MAISONS À LOUER */}
      <section id="listings" className="listings-section">
        <div className="section-header">
          <div>
            <h2>Nos Maisons Disponibles à la Location</h2>
            <p>Sélectionnez votre logement idéal pour un séjour tout confort.</p>
          </div>

          <div className="filter-pills">
            {categories.map((cat) => (
              <button
                key={cat}
                className={`filter-pill ${selectedFilter === cat ? 'active' : ''}`}
                onClick={() => setSelectedFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="listings-grid">
          {filteredProperties.map((house) => (
            <article key={house.id} className="property-card">
              <div className="property-card-img">
                <img src={house.image} alt={house.title} />
                <span className="property-tag">{house.category}</span>
              </div>

              <div className="property-card-body">
                <h3 className="property-card-title">{house.title}</h3>
                <p className="property-card-location">
                  {house.location} • {house.specs}
                </p>

                <div className="property-card-meta">
                  <div className="property-price">
                    {house.price}€ <span>/ {house.period}</span>
                  </div>
                  <button
                    className="btn-card-rent"
                    onClick={() => openBookingFor(house.title)}
                  >
                    Louer
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* MODALE DE RÉSERVATION */}
      {bookingModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setBookingModalOpen(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setBookingModalOpen(false)}
              aria-label="Fermer"
            >
              ×
            </button>

            {bookingConfirmed ? (
              <div>
                <h3>Demande envoyée !</h3>
                <p className="modal-subtitle">
                  Merci <strong>{formData.name}</strong>. Votre demande de location
                  pour <strong>{selectedHouse}</strong> du{' '}
                  <strong>{formData.checkIn}</strong> au{' '}
                  <strong>{formData.checkOut}</strong> a bien été enregistrée.
                </p>
                <button
                  className="btn-book-now"
                  style={{ width: '100%' }}
                  onClick={() => setBookingModalOpen(false)}
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit}>
                <h3>Réserver cette maison</h3>
                <p className="modal-subtitle">{selectedHouse}</p>

                <div className="form-group">
                  <label>Nom complet</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Nadia Ben Ali"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Adresse e-mail</label>
                  <input
                    type="email"
                    required
                    placeholder="vous@exemple.com"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Arrivée</label>
                    <input
                      type="date"
                      required
                      value={formData.checkIn}
                      onChange={(e) =>
                        setFormData({ ...formData, checkIn: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Départ</label>
                    <input
                      type="date"
                      required
                      value={formData.checkOut}
                      onChange={(e) =>
                        setFormData({ ...formData, checkOut: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Nombre de personnes</label>
                  <select
                    value={formData.guests}
                    onChange={(e) =>
                      setFormData({ ...formData, guests: e.target.value })
                    }
                  >
                    <option value="2">2 personnes</option>
                    <option value="4">4 personnes</option>
                    <option value="6">6 personnes</option>
                    <option value="8">8+ personnes</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="btn-book-now"
                  style={{ width: '100%', marginTop: '8px' }}
                >
                  Confirmer la réservation
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODALE LIGHTBOX POUR LES PHOTOS INTÉRIEURES */}
      {lightboxPhoto && (
        <div
          className="modal-backdrop"
          onClick={() => setLightboxPhoto(null)}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative' }}>
            <button
              className="modal-close"
              style={{ top: '-36px', right: '0', color: '#fff' }}
              onClick={() => setLightboxPhoto(null)}
            >
              ×
            </button>
            <img
              src={lightboxPhoto.src}
              alt={lightboxPhoto.label}
              className="lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}