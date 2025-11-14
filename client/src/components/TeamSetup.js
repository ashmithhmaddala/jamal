import React, { useState } from 'react';
import axios from 'axios';
import DecryptedText from './DecryptedText';
import FaultyTerminal from './FaultyTerminal';
import './TeamSetup.css';

function TeamSetup({ tempUserId, onComplete }) {
  const [username, setUsername] = useState('');
  const [team, setTeam] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim()) {
      setError('Please enter a username');
      return;
    }

    if (!team) {
      setError('Please select a team');
      return;
    }

    if (username.length < 3) {
      setError('Username must be at least 3 characters');
      return;
    }

    if (username.length > 20) {
      setError('Username must be less than 20 characters');
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setError('Username can only contain letters, numbers, and underscores');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/auth/complete-google-signup`,
        { tempUserId, username, team }
      );

      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onComplete(user);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to complete setup');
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
          tint="#16a085"
          mouseReact={true}
          mouseStrength={0.3}
          pageLoadAnimation={false}
          brightness={0.4}
        />
      </div>
      <div className="auth-card team-setup-card">
        <div className="logo-container">
          <img src="/logo.png" alt="Logo" className="auth-logo" />
        </div>
        <h1>
          <DecryptedText text="Complete Your Profile" animateOn="view" speed={80} sequential={true} />
        </h1>
        <p className="setup-subtitle">
          <DecryptedText text="Choose your username and team" animateOn="view" speed={100} sequential={true} delay={300} />
        </p>

        <form onSubmit={handleSubmit} className="setup-form">
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              maxLength={20}
              disabled={loading}
              autoFocus
            />
            <small>3-20 characters, letters, numbers, and underscores only</small>
          </div>

          <div className="form-group">
            <label>Select Your Team</label>
            <div className="team-selection">
              <div
                className={`team-card red-team ${team === 'red' ? 'selected' : ''}`}
                onClick={() => !loading && setTeam('red')}
              >
                <div className="team-icon">🔴</div>
                <h3>Red Team</h3>
                <p>Offensive Security</p>
                <ul>
                  <li>Hunt for flags</li>
                  <li>Find vulnerabilities</li>
                  <li>Earn points</li>
                </ul>
              </div>

              <div
                className={`team-card blue-team ${team === 'blue' ? 'selected' : ''}`}
                onClick={() => !loading && setTeam('blue')}
              >
                <div className="team-icon">🔵</div>
                <h3>Blue Team</h3>
                <p>Defensive Security</p>
                <ul>
                  <li>Monitor activities</li>
                  <li>Detect threats</li>
                  <li>Protect systems</li>
                </ul>
              </div>
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="setup-button" disabled={loading}>
            {loading ? 'Setting up...' : 'Complete Setup'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default TeamSetup;
