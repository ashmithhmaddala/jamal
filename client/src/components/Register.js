import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { FaCircle, FaGoogle } from 'react-icons/fa';
import DecryptedText from './DecryptedText';
import FaultyTerminal from './FaultyTerminal';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

function Register({ onRegister }) {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    team: 'red'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/api/auth/register`, {
        username: formData.username,
        password: formData.password,
        team: formData.team
      });
      onRegister(response.data.user, response.data.token);
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-terminal-background">
        <FaultyTerminal
          scale={1.2}
          gridMul={[2, 1]}
          digitSize={1.5}
          timeScale={0.3}
          scanlineIntensity={0.5}
          glitchAmount={0.3}
          flickerAmount={0.2}
          noiseAmp={0.3}
          curvature={0.15}
          tint="#3498db"
          mouseReact={true}
          mouseStrength={0.3}
          pageLoadAnimation={false}
          brightness={0.4}
        />
      </div>
      <div className="auth-card">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="auth-logo" />
        </div>
        <h1><DecryptedText text="Red vs Blue Team" animateOn="view" speed={80} sequential={true} /></h1>
        <h2 style={{ textAlign: 'center', marginBottom: '20px', fontSize: '18px' }}><DecryptedText text="Register" animateOn="view" speed={100} sequential={true} /></h2>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Choose Your Team</label>
            <select
              value={formData.team}
              onChange={(e) => setFormData({ ...formData, team: e.target.value })}
            >
              <option value="red"><FaCircle style={{ color: '#e74c3c' }} /> Red Team (Attackers)</option>
              <option value="blue"><FaCircle style={{ color: '#3498db' }} /> Blue Team (Defenders)</option>
            </select>
          </div>
          
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <div className="divider">
          <span>OR</span>
        </div>

        <button 
          onClick={() => window.location.href = `${API_URL}/api/auth/google`}
          className="btn-google"
          disabled={loading}
        >
          <FaGoogle style={{ marginRight: '10px' }} />
          Sign up with Google
        </button>
        
        <div className="auth-link">
          Already have an account? <Link to="/login">Login here</Link>
        </div>
      </div>
    </div>
  );
}

export default Register;
