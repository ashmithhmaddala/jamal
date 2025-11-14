import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TeamSetup from './TeamSetup';

function AuthCallback({ onLogin }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [showSetup, setShowSetup] = useState(false);
  const [tempUserId, setTempUserId] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');
    const userString = params.get('user');
    const error = params.get('error');
    const setupRequired = params.get('setupRequired');
    const tempId = params.get('tempUserId');

    if (error) {
      console.error('Authentication error:', error);
      navigate('/login?error=' + error);
      return;
    }

    if (setupRequired === 'true' && tempId) {
      // New user needs to complete profile
      setTempUserId(tempId);
      setShowSetup(true);
      return;
    }

    if (token && userString) {
      try {
        const user = JSON.parse(decodeURIComponent(userString));
        onLogin(user, token);
        navigate('/dashboard');
      } catch (err) {
        console.error('Error parsing user data:', err);
        navigate('/login?error=invalid_data');
      }
    } else {
      navigate('/login');
    }
  }, [location, navigate, onLogin]);

  const handleSetupComplete = (user) => {
    onLogin(user, localStorage.getItem('token'));
    navigate('/dashboard');
  };

  if (showSetup) {
    return <TeamSetup tempUserId={tempUserId} onComplete={handleSetupComplete} />;
  }

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh',
      color: '#fff'
    }}>
      <div>
        <h2>Authenticating...</h2>
        <p>Please wait while we sign you in.</p>
      </div>
    </div>
  );
}

export default AuthCallback;
