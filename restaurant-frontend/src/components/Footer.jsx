import { Link } from 'react-router-dom';
import { BRAND } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import Logo from './Logo';

export default function Footer({ compact = false }) {
  const year = new Date().getFullYear();
  const { user } = useAuth();

  if (compact) {
    return (
      <footer className="footer-compact">
        <span style={{ color: 'white' }}>© {year} {BRAND.name} · Back-office</span>
        <span>Secure online payments</span>
      </footer>
    );
  }

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Logo size={38} />
          <p className="footer-tagline">{BRAND.tagline}</p>
          <p className="footer-about">{BRAND.description}</p>
        </div>

        <div>
          <h4>Explore</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/menu">Menu</Link></li>
            <li><Link to="/cart">Cart</Link></li>
            {user && <li><Link to="/orders">My orders</Link></li>}
          </ul>
        </div>

        <div>
          <h4>Account</h4>
          <ul>
            {user ? (
              <li><Link to="/profile">My profile</Link></li>
            ) : (
              <>
                <li><Link to="/login">Log in</Link></li>
                <li><Link to="/register">Create account</Link></li>
              </>
            )}
          </ul>
        </div>

        <div>
          <h4>Visit us</h4>
          <ul className="footer-contact">
            <li><Icon name="pin" size={16} /><span>{BRAND.address}</span></li>
            <li><Icon name="phone" size={16} /><span>{BRAND.phone}</span></li>
            <li><Icon name="mail" size={16} /><span>{BRAND.email}</span></li>
            <li><Icon name="clock" size={16} /><span>{BRAND.hours}</span></li>
          </ul>
        </div>
      </div>

      <div className="container footer-bottom">
        <span style={{color:'white'}}>© {year} {BRAND.name}. All rights reserved.</span>
        <span className="footer-pay">
          <Icon name="lock" size={14} />
          Secure online payments
        </span>
      </div>
    </footer>
  );
}
