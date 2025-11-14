import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import LetterGlitch from './LetterGlitch';
import DecryptedText from './DecryptedText';
import { FaTrophy, FaBullseye, FaBell, FaBullhorn, FaChartLine, FaFlag, FaLightbulb, FaClock, FaExclamationTriangle } from 'react-icons/fa';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

function Dashboard({ user, token, socket, onLogout }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [challenges, setChallenges] = useState([]);
  const [scoreboard, setScoreboard] = useState([]);
  const [activities, setActivities] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [keyInput, setKeyInput] = useState('');
  const [submitMessage, setSubmitMessage] = useState({ type: '', text: '' });
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [challengeKey, setChallengeKey] = useState('');
  const [challengeSubmitMessage, setChallengeSubmitMessage] = useState({ type: '', text: '' });
  const [notificationBanner, setNotificationBanner] = useState(null);
  
  const activitiesEndRef = useRef(null);
  const announcementsEndRef = useRef(null);

  // Memoize expensive calculations for admin stats
  const topContributors = useMemo(() => {
    if (user.team !== 'admin') return { red: [], blue: [] };
    
    const redContributors = activities
      .filter(a => a.action === 'KEY_FOUND' && a.team === 'red')
      .reduce((acc, activity) => {
        const username = activity.username;
        const pointsMatch = activity.details.match(/\+(\d+) points/);
        const points = pointsMatch ? parseInt(pointsMatch[1]) : 0;
        if (!acc[username]) acc[username] = { username, points: 0, count: 0 };
        acc[username].points += points;
        acc[username].count += 1;
        return acc;
      }, {});
    
    const blueContributors = activities
      .filter(a => a.action === 'KEY_FOUND' && a.team === 'blue')
      .reduce((acc, activity) => {
        const username = activity.username;
        const pointsMatch = activity.details.match(/\+(\d+) points/);
        const points = pointsMatch ? parseInt(pointsMatch[1]) : 0;
        if (!acc[username]) acc[username] = { username, points: 0, count: 0 };
        acc[username].points += points;
        acc[username].count += 1;
        return acc;
      }, {});
    
    return {
      red: Object.values(redContributors).sort((a, b) => b.points - a.points).slice(0, 3),
      blue: Object.values(blueContributors).sort((a, b) => b.points - a.points).slice(0, 3)
    };
  }, [activities, user.team]);

  useEffect(() => {
    fetchData();
    setupSocketListeners();
    requestNotificationPermission();

    return () => {
      socket.off('new-activity');
      socket.off('new-announcement');
      socket.off('announcement-deleted');
      socket.off('scoreboard-update');
      socket.off('red-team-activity');
    };
  }, []);

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch (error) {
        console.log('Notification permission denied');
      }
    }
  };

  const fetchData = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [challengesRes, scoreboardRes, logsRes, announcementsRes, submissionsRes] = await Promise.all([
        axios.get(`${API_URL}/api/challenges`, config),
        axios.get(`${API_URL}/api/scoreboard`),
        axios.get(`${API_URL}/api/logs`, config),
        axios.get(`${API_URL}/api/announcements`, config),
        axios.get(`${API_URL}/api/user/submissions`, config)
      ]);

      setChallenges(challengesRes.data);
      setScoreboard(scoreboardRes.data);
      setActivities(logsRes.data);
      setAnnouncements(announcementsRes.data);
      setSubmissions(submissionsRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const setupSocketListeners = () => {
    socket.on('new-activity', (activity) => {
      setActivities((prev) => [activity, ...prev].slice(0, 100));
    });

    socket.on('new-announcement', (announcement) => {
      setAnnouncements((prev) => [announcement, ...prev]);
      scrollToBottom(announcementsEndRef);
      // Show browser notification for new announcements
      showNotification(`New Announcement: ${announcement.title}`, announcement.message);
      // Show in-app notification banner
      showInAppNotification(announcement);
    });

    socket.on('announcement-deleted', (data) => {
      setAnnouncements((prev) => prev.filter(a => a.id !== data.id));
    });

    socket.on('scoreboard-update', (newScoreboard) => {
      setScoreboard(newScoreboard);
    });

    socket.on('red-team-activity', (activity) => {
      if (user.team === 'blue') {
        // Blue team gets notifications about red team activities
        showNotification(`Red Team Activity: ${activity.action}`);
      }
    });
  };

  const scrollToBottom = (ref) => {
    ref.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const showNotification = (title, message) => {
    if (Notification.permission === 'granted') {
      new Notification(title || 'Game Update', { 
        body: message,
        icon: '/favicon.ico',
        badge: '/favicon.ico'
      });
    }
  };

  const showInAppNotification = (announcement) => {
    setNotificationBanner(announcement);
    // Auto-hide after 10 seconds
    setTimeout(() => {
      setNotificationBanner(null);
    }, 10000);
  };

  const dismissNotification = () => {
    setNotificationBanner(null);
  };



  const handleSubmitKey = async (e) => {
    e.preventDefault();
    setSubmitMessage({ type: '', text: '' });

    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const response = await axios.post(`${API_URL}/api/challenges/submit`, 
        { key: keyInput }, 
        config
      );

      setSubmitMessage({
        type: 'success',
        text: `✓ Correct! You earned ${response.data.points} points for "${response.data.challenge}"!`
      });
      setKeyInput('');
      
      // Refresh data
      setTimeout(() => {
        fetchData();
        setSubmitMessage({ type: '', text: '' });
      }, 3000);
    } catch (error) {
      setSubmitMessage({
        type: 'error',
        text: error.response?.data?.error || 'Invalid key'
      });
    }
  };

  const handleChallengeClick = (challenge) => {
    setSelectedChallenge(challenge);
    setChallengeKey('');
    setChallengeSubmitMessage({ type: '', text: '' });
  };

  const handleChallengeSubmit = async (e) => {
    e.preventDefault();
    setChallengeSubmitMessage({ type: '', text: '' });

    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const response = await axios.post(`${API_URL}/api/challenges/submit`, 
        { key: challengeKey }, 
        config
      );

      setChallengeSubmitMessage({
        type: 'success',
        text: `✓ Correct! You earned ${response.data.points} points!`
      });
      setChallengeKey('');
      
      // Refresh data and close modal after delay
      setTimeout(() => {
        fetchData();
        setSelectedChallenge(null);
        setChallengeSubmitMessage({ type: '', text: '' });
      }, 2000);
    } catch (error) {
      setChallengeSubmitMessage({
        type: 'error',
        text: error.response?.data?.error || 'Invalid key'
      });
    }
  };

  const getDifficultyBadge = (difficulty) => {
    const badges = {
      easy: <span className="badge badge-easy">Easy</span>,
      medium: <span className="badge badge-medium">Medium</span>,
      hard: <span className="badge badge-hard">Hard</span>,
      expert: <span className="badge badge-expert">Expert</span>
    };
    return badges[difficulty] || <span className="badge badge-medium">Medium</span>;
  };

  const parseFileAttachments = (fileAttachments) => {
    if (!fileAttachments) return [];
    try {
      return JSON.parse(fileAttachments);
    } catch {
      return [];
    }
  };

  const getTeamBadge = (team) => {
    const badges = {
      red: <span className="badge badge-red">RED</span>,
      blue: <span className="badge badge-blue">BLUE</span>,
      admin: <span className="badge badge-admin">ADMIN</span>
    };
    return badges[team] || team;
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case 'urgent':
        return <FaExclamationTriangle style={{ color: '#e74c3c', marginRight: '8px' }} />;
      case 'high':
        return <FaBullhorn style={{ color: '#f39c12', marginRight: '8px' }} />;
      case 'normal':
        return <FaBullhorn style={{ color: '#3498db', marginRight: '8px' }} />;
      default:
        return <FaBullhorn style={{ color: '#95a5a6', marginRight: '8px' }} />;
    }
  };

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'announcement-urgent';
      case 'high':
        return 'announcement-high';
      case 'normal':
        return 'announcement-normal';
      default:
        return 'announcement-low';
    }
  };

  return (
    <div className="dashboard-container">
      {/* Full Page Glitch Background */}
      <div className="fullpage-glitch-background">
        <LetterGlitch 
          glitchColors={['#e74c3c', '#3498db', '#16a085', '#f39c12']}
          glitchSpeed={150}
          centerVignette={false}
          outerVignette={true}
          smooth={true}
        />
      </div>

      {/* Content Overlay */}
      <div className="dashboard-content-overlay">
        {/* Notification Banner */}
        {notificationBanner && (
          <div className={`notification-banner notification-${notificationBanner.priority}`}>
            <div className="notification-content">
              <div className="notification-icon">
                <FaBullhorn />
              </div>
              <div className="notification-text">
                <strong>{notificationBanner.title}</strong>
                <p>{notificationBanner.message}</p>
                <small>From: {notificationBanner.admin_name}</small>
              </div>
              <button className="notification-close" onClick={dismissNotification}>×</button>
            </div>
          </div>
        )}

        <div className="dashboard-header">
          <div className="header-title">
            <h1>
              <img src="/logo.png" alt="Logo" className="dashboard-logo" />
              Red vs Blue Team Platform
            </h1>
            <span className="header-divider"></span>
            <p>
              Welcome, <strong className={`${user.team}-team`}>{user.username}</strong>
            </p>
          </div>
          <div className="user-info">
            {getTeamBadge(user.team)}
            {user.team === 'admin' && (
              <button onClick={() => navigate('/admin')} className="btn-secondary">
                Admin Panel
              </button>
            )}
            <button onClick={onLogout} className="btn-danger">
              Logout
            </button>
          </div>
        </div>

        <div className="tab-buttons" style={{ marginBottom: '20px' }}>
          <button 
            onClick={() => setActiveTab('overview')} 
            className={activeTab === 'overview' ? 'btn-primary' : 'btn-secondary'}
          >
            Overview
          </button>
          <button 
            onClick={() => setActiveTab('challenges')} 
            className={activeTab === 'challenges' ? 'btn-primary' : 'btn-secondary'}
          >
            Challenges
          </button>
          <button 
            onClick={() => setActiveTab('activity')} 
            className={activeTab === 'activity' ? 'btn-primary' : 'btn-secondary'}
          >
            Live Activity
          </button>
          <button 
            onClick={() => setActiveTab('announcements')} 
            className={activeTab === 'announcements' ? 'btn-primary' : 'btn-secondary'}
          >
            <FaBullhorn style={{ marginRight: '5px' }} />Announcements
          </button>
        </div>

        {activeTab === 'overview' && (
          <div className="dashboard-grid">
          <div className="dashboard-section">
            <h2><FaTrophy style={{ marginRight: '8px' }} />Team Scoreboard</h2>
            {scoreboard.length === 0 ? (
              <div className="scoreboard-empty">
                <FaTrophy />
                <p>No teams have scored yet. Be the first to capture a flag!</p>
              </div>
            ) : (
              <div className="team-scoreboard">
                {scoreboard.map((teamScore, index) => {
                  const isWinning = index === 0 && scoreboard.length > 1 && teamScore.score > 0;
                  return (
                    <div key={teamScore.team} className={`team-score-card ${teamScore.team}-team-card ${isWinning ? 'winning-team' : ''}`}>
                      <div className="team-score-header">
                        <div className="team-rank">
                          <span className={`rank-number rank-${index + 1}`}>#{index + 1}</span>
                        </div>
                        <div className="team-name">
                          <h3>{teamScore.team.toUpperCase()} TEAM</h3>
                          {getTeamBadge(teamScore.team)}
                        </div>
                      </div>
                      <div className="team-score-points">
                        <FaTrophy style={{ marginRight: '10px', fontSize: '30px' }} />
                        <span className="score-value">{teamScore.score}</span>
                        <span className="score-label">points</span>
                      </div>
                      {isWinning && (
                        <div className="winning-badge">
                          <FaTrophy /> LEADING
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="dashboard-section">
            {user.team === 'admin' ? (
              <>
                <h2><FaChartLine style={{ marginRight: '8px' }} />Game Statistics</h2>
                <div style={{ fontSize: '18px', marginBottom: '20px' }}>
                  <p><FaTrophy style={{ marginRight: '8px', color: '#f39c12' }} />Total Challenges: <strong style={{ color: '#f39c12' }}>{challenges.length}</strong></p>
                  <p><FaFlag style={{ marginRight: '8px', color: '#e74c3c' }} />Red Team Score: <strong style={{ color: '#e74c3c' }}>
                    {scoreboard.find(s => s.team === 'red')?.score || 0}
                  </strong></p>
                  <p><FaFlag style={{ marginRight: '8px', color: '#3498db' }} />Blue Team Score: <strong style={{ color: '#3498db' }}>
                    {scoreboard.find(s => s.team === 'blue')?.score || 0}
                  </strong></p>
                  <p><FaBell style={{ marginRight: '8px', color: '#16a085' }} />Total Activities: <strong style={{ color: '#16a085' }}>{activities.length}</strong></p>
                  <p><FaBullhorn style={{ marginRight: '8px', color: '#9b59b6' }} />Announcements Posted: <strong style={{ color: '#9b59b6' }}>{announcements.length}</strong></p>
                </div>

                <h3 style={{ marginTop: '25px', marginBottom: '15px' }}>
                  <FaTrophy style={{ marginRight: '8px' }} />Top Contributors
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  {/* Red Team Top Contributors */}
                  <div className="team-contributors red-team-contributors">
                    <h4 style={{ marginBottom: '10px', color: '#e74c3c', fontSize: '14px', textTransform: 'uppercase' }}>
                      🔴 Red Team MVPs
                    </h4>
                    {topContributors.red.length > 0 ? topContributors.red.map((player, idx) => (
                        <div key={player.username} className="contributor-item" style={{ 
                          padding: '8px 12px', 
                          background: 'rgba(231, 76, 60, 0.1)', 
                          borderRadius: '6px', 
                          marginBottom: '6px',
                          fontSize: '13px'
                        }}>
                          <span style={{ fontWeight: '600' }}>#{idx + 1} {player.username}</span>
                        <span style={{ float: 'right', color: '#f39c12' }}>{player.count} flags • {player.points}pts</span>
                      </div>
                    )) : (
                      <p style={{ fontSize: '13px', color: '#95a5a6', fontStyle: 'italic' }}>No captures yet</p>
                    )}
                  </div>

                  {/* Blue Team Top Contributors */}
                  <div className="team-contributors blue-team-contributors">
                    <h4 style={{ marginBottom: '10px', color: '#3498db', fontSize: '14px', textTransform: 'uppercase' }}>
                      🔵 Blue Team MVPs
                    </h4>
                    {topContributors.blue.length > 0 ? topContributors.blue.map((player, idx) => (
                        <div key={player.username} className="contributor-item" style={{ 
                          padding: '8px 12px', 
                          background: 'rgba(52, 152, 219, 0.1)', 
                          borderRadius: '6px', 
                          marginBottom: '6px',
                          fontSize: '13px'
                        }}>
                          <span style={{ fontWeight: '600' }}>#{idx + 1} {player.username}</span>
                        <span style={{ float: 'right', color: '#f39c12' }}>{player.count} flags • {player.points}pts</span>
                      </div>
                    )) : (
                      <p style={{ fontSize: '13px', color: '#95a5a6', fontStyle: 'italic' }}>No captures yet</p>
                    )}
                  </div>
                </div>                <div className="admin-quick-actions" style={{ marginTop: '20px' }}>
                  <button onClick={() => navigate('/admin')} className="btn-primary" style={{ width: '100%' }}>
                    <FaBullseye style={{ marginRight: '8px' }} />
                    Go to Admin Panel
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2><FaBullseye style={{ marginRight: '8px' }} />Your Team Progress</h2>
                <div style={{ fontSize: '18px', marginBottom: '20px' }}>
                  <p>Your Team: {getTeamBadge(user.team)}</p>
                  <p><FaTrophy style={{ marginRight: '8px', color: '#f39c12' }} />Team Score: <strong style={{ color: '#f39c12' }}>
                    {scoreboard.find(s => s.team === user.team)?.score || 0}
                  </strong></p>
                  <p><FaFlag style={{ marginRight: '8px', color: '#16a085' }} />Your Contributions: <strong>{submissions.length} flags captured</strong></p>
                </div>
                
                {submissions.length > 0 && (
                  <>
                    <h3 style={{ marginTop: '20px', marginBottom: '10px' }}>Flags You Captured:</h3>
                    {submissions.map((sub) => (
                      <div key={sub.id} className="challenge-card">
                        <strong>{sub.name}</strong> - {sub.points} points
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </div>

          <div className="dashboard-section">
            <h2><FaBell style={{ marginRight: '8px' }} />Recent Activity</h2>
            <div className="activity-feed">
              {activities.slice(0, 10).map((activity, index) => (
                <div key={index} className={`activity-item ${activity.team}-activity`}>
                  <div>
                    <strong>{activity.username}</strong> {getTeamBadge(activity.team)}
                  </div>
                  <div>{activity.action}: {activity.details}</div>
                  <div className="activity-timestamp"><FaClock style={{ marginRight: '5px' }} />{formatTimestamp(activity.timestamp)}</div>
                </div>
              ))}
              <div ref={activitiesEndRef} />
            </div>
          </div>
        </div>
      )}

        {activeTab === 'challenges' && (
        <div className="dashboard-section">
          <h2><FaBullseye style={{ marginRight: '8px' }} />Available Challenges</h2>
          {user.team === 'red' && (
            <>
              <form onSubmit={handleSubmitKey} className="submit-key-form">
                <input
                  type="text"
                  placeholder="Enter flag (e.g., FLAG{...})"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary">Submit Key</button>
              </form>
              
              {submitMessage.text && (
                <div className={submitMessage.type === 'success' ? 'success-message' : 'error-message'} style={{ marginTop: '15px' }}>
                  {submitMessage.text}
                </div>
              )}
            </>
          )}

          <div className="challenge-list" style={{ marginTop: '20px' }}>
            {challenges.map((challenge) => (
              <div 
                key={challenge.id} 
                className="challenge-card clickable-card"
                onClick={() => handleChallengeClick(challenge)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3><DecryptedText text={challenge.name} speed={60} maxIterations={15} /></h3>
                  {getDifficultyBadge(challenge.difficulty)}
                </div>
                <div className="challenge-points">Points: {challenge.points}</div>
                <div style={{ marginTop: '10px', color: '#95a5a6' }}>
                  <FaLightbulb style={{ marginRight: '5px' }} /><strong>Hint:</strong> {challenge.hint}
                </div>
                {submissions.find(s => s.id === challenge.id) && (
                  <div style={{ marginTop: '10px', color: '#16a085' }}><FaFlag style={{ marginRight: '5px' }} />Completed</div>
                )}
              </div>
            ))}
          </div>
          
          {user.team === 'red' && (
            <div className="tips-section">
              <h3><FaLightbulb />Tips for Red Team</h3>
              <ul>
                <li>Explore different URL paths and routes</li>
                <li>Check HTTP headers in network requests</li>
                <li>Inspect the page source code</li>
                <li>Open the browser developer console</li>
                <li>Try common API endpoints like /api/hidden/*</li>
              </ul>
            </div>
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="dashboard-section">
          <h2><FaChartLine style={{ marginRight: '8px' }} />Live Activity Feed</h2>
          <div className="activity-feed" style={{ maxHeight: '600px' }}>
            {activities.map((activity, index) => (
              <div key={index} className={`activity-item ${activity.team}-activity`}>
                <div>
                  <strong>{activity.username}</strong> {getTeamBadge(activity.team)}
                </div>
                <div><strong>{activity.action}</strong></div>
                <div>{activity.details}</div>
                <div className="activity-timestamp">
                  <FaClock style={{ marginRight: '5px' }} />{formatTimestamp(activity.timestamp)} • IP: {activity.ip_address || 'N/A'}
                </div>
              </div>
            ))}
            <div ref={activitiesEndRef} />
          </div>
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="dashboard-section">
          <h2><FaBullhorn style={{ marginRight: '8px' }} />Admin Announcements & Hints</h2>
          <div className="announcements-container">
            {announcements.length === 0 ? (
              <div className="empty-state">
                <FaBullhorn />
                <p>No announcements yet. Check back later for hints and updates!</p>
              </div>
            ) : (
              <div className="announcements-list">
                {announcements.map((announcement, index) => (
                  <div key={index} className={`announcement-card ${getPriorityClass(announcement.priority)}`}>
                    <div className="announcement-header">
                      <div className="announcement-title">
                        {getPriorityIcon(announcement.priority)}
                        <strong>{announcement.title}</strong>
                      </div>
                      <div className="announcement-meta">
                        <span className="badge badge-admin">{announcement.admin_name}</span>
                        <span className="activity-timestamp">
                          <FaClock style={{ marginRight: '5px' }} />
                          {formatTimestamp(announcement.timestamp)}
                        </span>
                      </div>
                    </div>
                    <div className="announcement-message">
                      {announcement.message}
                    </div>
                  </div>
                ))}
                <div ref={announcementsEndRef} />
              </div>
            )}
          </div>
        </div>
      )}
      </div>

      {/* Challenge Detail Modal */}
      {selectedChallenge && (
        <div className="modal-overlay" onClick={() => setSelectedChallenge(null)}>
          <div className="modal-content challenge-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedChallenge(null)}>×</button>
            
            <div className="modal-header">
              <h2>{selectedChallenge.name}</h2>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {getDifficultyBadge(selectedChallenge.difficulty)}
                <span className="challenge-points" style={{ fontSize: '16px' }}>
                  {selectedChallenge.points} points
                </span>
              </div>
            </div>

            <div className="modal-body">
              <div className="challenge-description">
                <h3>Description</h3>
                <p>{selectedChallenge.description || 'No description available.'}</p>
              </div>

              {selectedChallenge.location && (
                <div className="challenge-location">
                  <h3>Location</h3>
                  <p><strong>{selectedChallenge.location}</strong></p>
                </div>
              )}

              {selectedChallenge.hint && (
                <div className="challenge-hint">
                  <h3><FaLightbulb style={{ marginRight: '8px' }} />Hint</h3>
                  <p>{selectedChallenge.hint}</p>
                </div>
              )}

              {selectedChallenge.file_attachments && parseFileAttachments(selectedChallenge.file_attachments).length > 0 && (
                <div className="challenge-files">
                  <h3>File Attachments</h3>
                  <div className="file-list">
                    {parseFileAttachments(selectedChallenge.file_attachments).map((file, index) => (
                      <a 
                        key={index} 
                        href={file.url} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="file-link"
                      >
                        📄 {file.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {submissions.find(s => s.id === selectedChallenge.id) ? (
                <div className="challenge-completed" style={{ marginTop: '20px', padding: '15px', background: 'rgba(22, 160, 133, 0.1)', borderRadius: '8px', color: '#16a085' }}>
                  <FaFlag style={{ marginRight: '8px' }} />
                  <strong>Challenge Completed!</strong>
                </div>
              ) : user.team !== 'admin' && (
                <div className="challenge-submit-section">
                  <h3>Submit Flag</h3>
                  <form onSubmit={handleChallengeSubmit}>
                    <input
                      type="text"
                      placeholder="Enter flag (e.g., FLAG{...})"
                      value={challengeKey}
                      onChange={(e) => setChallengeKey(e.target.value)}
                      required
                      autoFocus
                    />
                    <button type="submit" className="btn-primary" style={{ marginTop: '10px' }}>
                      Submit Flag
                    </button>
                  </form>
                  
                  {challengeSubmitMessage.text && (
                    <div 
                      className={challengeSubmitMessage.type === 'success' ? 'success-message' : 'error-message'} 
                      style={{ marginTop: '15px' }}
                    >
                      {challengeSubmitMessage.text}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
