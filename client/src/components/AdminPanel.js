import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import LetterGlitch from './LetterGlitch';
import DecryptedText from './DecryptedText';
import { FaCog, FaBullseye, FaChartBar, FaPlus, FaEdit, FaTrash, FaClock, FaBullhorn } from 'react-icons/fa';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

function AdminPanel({ user, token, socket, onLogout }) {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState([]);
  const [activities, setActivities] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    keyValue: '',
    points: '',
    location: '',
    hint: '',
    isActive: true
  });
  const [fileLinks, setFileLinks] = useState([{ name: '', url: '' }]);
  const [announcementData, setAnnouncementData] = useState({
    title: '',
    message: '',
    priority: 'normal'
  });
  const [customAlert, setCustomAlert] = useState({ show: false, message: '', type: 'error' });
  const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null });

  useEffect(() => {
    fetchAdminData();
    
    socket.on('new-activity', (activity) => {
      setActivities((prev) => [activity, ...prev].slice(0, 100));
    });

    socket.on('new-announcement', (announcement) => {
      setAnnouncements((prev) => [announcement, ...prev]);
    });

    socket.on('announcement-deleted', (data) => {
      setAnnouncements((prev) => prev.filter(a => a.id !== data.id));
    });

    return () => {
      socket.off('new-activity');
      socket.off('new-announcement');
      socket.off('announcement-deleted');
    };
  }, []);

  const fetchAdminData = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [challengesRes, logsRes, announcementsRes] = await Promise.all([
        axios.get(`${API_URL}/api/admin/challenges`, config),
        axios.get(`${API_URL}/api/logs`, config),
        axios.get(`${API_URL}/api/announcements`, config)
      ]);

      setChallenges(challengesRes.data);
      setActivities(logsRes.data);
      setAnnouncements(announcementsRes.data);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    }
  };

  const handleCreateChallenge = () => {
    setEditingChallenge(null);
    setFormData({
      name: '',
      description: '',
      keyValue: '',
      points: '',
      location: '',
      hint: '',
      difficulty: 'medium',
      fileAttachments: '',
      isActive: true
    });
    setFileLinks([{ name: '', url: '' }]);
    setShowModal(true);
  };

  const handleEditChallenge = (challenge) => {
    setEditingChallenge(challenge);
    setFormData({
      name: challenge.name,
      description: challenge.description || '',
      keyValue: challenge.key_value,
      points: challenge.points,
      location: challenge.location,
      hint: challenge.hint,
      difficulty: challenge.difficulty || 'medium',
      fileAttachments: challenge.file_attachments || '',
      isActive: challenge.is_active === 1
    });
    
    // Parse existing file attachments
    try {
      const parsed = challenge.file_attachments ? JSON.parse(challenge.file_attachments) : [];
      setFileLinks(parsed.length > 0 ? parsed : [{ name: '', url: '' }]);
    } catch {
      setFileLinks([{ name: '', url: '' }]);
    }
    
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      // Filter out empty file links and convert to JSON
      const validFileLinks = fileLinks.filter(link => link.name.trim() && link.url.trim());
      const fileAttachmentsJson = validFileLinks.length > 0 ? JSON.stringify(validFileLinks) : null;
      
      const data = {
        name: formData.name,
        description: formData.description,
        keyValue: formData.keyValue,
        points: parseInt(formData.points),
        location: formData.location,
        hint: formData.hint,
        difficulty: formData.difficulty,
        fileAttachments: fileAttachmentsJson,
        isActive: formData.isActive ? 1 : 0
      };

      if (editingChallenge) {
        await axios.put(`${API_URL}/api/admin/challenges/${editingChallenge.id}`, data, config);
      } else {
        await axios.post(`${API_URL}/api/admin/challenges`, data, config);
      }

      setShowModal(false);
      fetchAdminData();
    } catch (error) {
      console.error('Error saving challenge:', error);
      setCustomAlert({ show: true, message: 'Failed to save challenge. Please try again.', type: 'error' });
    }
  };

  const addFileLink = () => {
    setFileLinks([...fileLinks, { name: '', url: '' }]);
  };

  const removeFileLink = (index) => {
    const updated = fileLinks.filter((_, i) => i !== index);
    setFileLinks(updated.length > 0 ? updated : [{ name: '', url: '' }]);
  };

  const updateFileLink = (index, field, value) => {
    const updated = [...fileLinks];
    updated[index][field] = value;
    setFileLinks(updated);
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      show: true,
      message: 'Are you sure you want to delete this challenge? This action cannot be undone.',
      onConfirm: async () => {
        try {
          const config = { headers: { Authorization: `Bearer ${token}` } };
          await axios.delete(`${API_URL}/api/admin/challenges/${id}`, config);
          fetchAdminData();
          setConfirmDialog({ show: false, message: '', onConfirm: null });
        } catch (error) {
          console.error('Error deleting challenge:', error);
          setConfirmDialog({ show: false, message: '', onConfirm: null });
          setCustomAlert({ show: true, message: 'Failed to delete challenge. Please try again.', type: 'error' });
        }
      }
    });
  };

  const handlePostAnnouncement = async (e) => {
    e.preventDefault();
    
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.post(`${API_URL}/api/admin/announcements`, announcementData, config);

      setShowAnnouncementModal(false);
      setAnnouncementData({
        title: '',
        message: '',
        priority: 'normal'
      });
      fetchAdminData();
    } catch (error) {
      console.error('Error posting announcement:', error);
      setCustomAlert({ show: true, message: 'Failed to post announcement. Please try again.', type: 'error' });
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    setConfirmDialog({
      show: true,
      message: 'Are you sure you want to delete this announcement?',
      onConfirm: async () => {
        try {
          const config = { headers: { Authorization: `Bearer ${token}` } };
          await axios.delete(`${API_URL}/api/admin/announcements/${id}`, config);
          fetchAdminData();
          setConfirmDialog({ show: false, message: '', onConfirm: null });
        } catch (error) {
          console.error('Error deleting announcement:', error);
          setConfirmDialog({ show: false, message: '', onConfirm: null });
          setCustomAlert({ show: true, message: 'Failed to delete announcement. Please try again.', type: 'error' });
        }
      }
    });
  };

  return (
    <div className="admin-panel-container">
      {/* Full Page Glitch Background */}
      <div className="fullpage-glitch-background">
        <LetterGlitch 
          glitchColors={['#f39c12', '#e67e22', '#d35400', '#16a085']}
          glitchSpeed={50}
          centerVignette={false}
          outerVignette={true}
          smooth={true}
        />
      </div>

      {/* Content Overlay */}
      <div className="admin-panel-content">
        {/* Top Navigation Bar */}
        <div className="admin-top-bar">
          <div className="admin-top-left">
            <img src="/logo.png" alt="Logo" className="dashboard-logo" style={{ height: '48px' }} />
            <div>
              <h1><DecryptedText text="Admin Control Panel" animateOn="view" speed={80} sequential={true} /></h1>
              <p>Manage challenges, announcements, and monitor activity</p>
            </div>
          </div>
          <div className="admin-top-right">
            <span className="badge badge-admin">ADMINISTRATOR</span>
            <button onClick={() => navigate('/dashboard')} className="btn-secondary">
              Back to Dashboard
            </button>
            <button onClick={onLogout} className="btn-danger">
              Logout
            </button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="admin-stats-overview">
          <div className="admin-stat-box">
            <div className="stat-icon" style={{ background: 'rgba(22, 160, 133, 0.2)', color: '#16a085' }}>
              <FaBullseye />
            </div>
            <div className="stat-info">
              <div className="stat-value">{challenges.length}</div>
              <div className="stat-label"><DecryptedText text="Total Challenges" animateOn="view" speed={120} sequential={true} /></div>
            </div>
          </div>
          <div className="admin-stat-box">
            <div className="stat-icon" style={{ background: 'rgba(52, 152, 219, 0.2)', color: '#3498db' }}>
              <FaBullhorn />
            </div>
            <div className="stat-info">
              <div className="stat-value">{announcements.length}</div>
              <div className="stat-label"><DecryptedText text="Announcements" animateOn="view" speed={120} sequential={true} /></div>
            </div>
          </div>
          <div className="admin-stat-box">
            <div className="stat-icon" style={{ background: 'rgba(243, 156, 18, 0.2)', color: '#f39c12' }}>
              <FaChartBar />
            </div>
            <div className="stat-info">
              <div className="stat-value">{activities.length}</div>
              <div className="stat-label"><DecryptedText text="Recent Activities" animateOn="view" speed={120} sequential={true} /></div>
            </div>
          </div>
          <div className="admin-stat-box">
            <div className="stat-icon" style={{ background: 'rgba(46, 204, 113, 0.2)', color: '#2ecc71' }}>
              <FaClock />
            </div>
            <div className="stat-info">
              <div className="stat-value">{challenges.filter(c => c.is_active).length}</div>
              <div className="stat-label"><DecryptedText text="Active Challenges" animateOn="view" speed={120} sequential={true} /></div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="admin-main-grid">
          {/* Announcements Section */}
          <div className="admin-card admin-card-full">
            <div className="admin-card-header">
              <div className="admin-card-title">
                <FaBullhorn />
                <h2><DecryptedText text="Announcements & Hints" animateOn="view" speed={100} sequential={true} /></h2>
              </div>
              <button onClick={() => setShowAnnouncementModal(true)} className="btn-primary">
                <FaPlus />
                New Announcement
              </button>
            </div>
            
            <div className="admin-card-body">
              {announcements.length === 0 ? (
                <div className="empty-state">
                  <FaBullhorn />
                  <p>No announcements yet. Post your first announcement to communicate with players.</p>
                </div>
              ) : (
                <div className="admin-announcements-grid">
                  {announcements.map((announcement) => (
                    <div key={announcement.id} className={`admin-announcement-card priority-${announcement.priority}`}>
                      <div className="announcement-header">
                        <div className="announcement-title-row">
                          <h3>{announcement.title}</h3>
                          <span className={`priority-badge priority-${announcement.priority}`}>
                            {announcement.priority}
                          </span>
                        </div>
                        <button 
                          onClick={() => handleDeleteAnnouncement(announcement.id)} 
                          className="btn-icon btn-danger"
                          title="Delete announcement"
                        >
                          <FaTrash />
                        </button>
                      </div>
                      <p className="announcement-message">{announcement.message}</p>
                      <div className="announcement-footer">
                        <FaClock />
                        <span>{new Date(announcement.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Challenges Section */}
          <div className="admin-card admin-card-full">
            <div className="admin-card-header">
              <div className="admin-card-title">
                <FaBullseye />
                <h2><DecryptedText text="Challenge Management" animateOn="view" speed={100} sequential={true} /></h2>
              </div>
              <button onClick={handleCreateChallenge} className="btn-primary">
                <FaPlus />
                Create Challenge
              </button>
            </div>
            
            <div className="admin-card-body">
              {challenges.length === 0 ? (
                <div className="empty-state">
                  <FaBullseye />
                  <p>No challenges created yet. Add your first challenge to get started.</p>
                </div>
              ) : (
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Challenge Name</th>
                        <th>Key</th>
                        <th>Points</th>
                        <th>Location</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {challenges.map((challenge) => (
                        <tr key={challenge.id}>
                          <td className="td-id">{challenge.id}</td>
                          <td className="td-name">{challenge.name}</td>
                          <td className="td-key"><code>{challenge.key_value}</code></td>
                          <td className="td-points">{challenge.points} pts</td>
                          <td className="td-location">{challenge.location}</td>
                          <td className="td-status">
                            {challenge.is_active ? (
                              <span className="status-badge status-active">Active</span>
                            ) : (
                              <span className="status-badge status-inactive">Inactive</span>
                            )}
                          </td>
                          <td className="td-actions">
                            <button 
                              onClick={() => handleEditChallenge(challenge)} 
                              className="btn-icon btn-secondary"
                              title="Edit challenge"
                            >
                              <FaEdit />
                            </button>
                            <button 
                              onClick={() => handleDelete(challenge.id)} 
                              className="btn-icon btn-danger"
                              title="Delete challenge"
                            >
                              <FaTrash />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Activity Monitor Section */}
          <div className="admin-card admin-card-full">
            <div className="admin-card-header">
              <div className="admin-card-title">
                <FaChartBar />
                <h2><DecryptedText text="Activity Monitor" animateOn="view" speed={100} sequential={true} /></h2>
              </div>
            </div>
            
            <div className="admin-card-body">
              {activities.length === 0 ? (
                <div className="empty-state">
                  <FaChartBar />
                  <p>No activity recorded yet.</p>
                </div>
              ) : (
                <div className="admin-activity-feed">
                  {activities.map((activity, index) => (
                    <div key={index} className={`admin-activity-item team-${activity.team}`}>
                      <div className="activity-left">
                        <div className="activity-user">
                          <strong>{activity.username}</strong>
                          <span className={`team-badge team-${activity.team}`}>
                            {activity.team.toUpperCase()}
                          </span>
                        </div>
                        <div className="activity-action">{activity.action}</div>
                        <div className="activity-details">{activity.details}</div>
                      </div>
                      <div className="activity-right">
                        <div className="activity-time">
                          <FaClock />
                          {new Date(activity.timestamp).toLocaleTimeString()}
                        </div>
                        <div className="activity-date">
                          {new Date(activity.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showAnnouncementModal && (
        <div className="modal-overlay" onClick={() => setShowAnnouncementModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2><FaBullhorn style={{ marginRight: '8px' }} />Post New Announcement</h2>
            <form onSubmit={handlePostAnnouncement}>
              <div className="form-group">
                <label>Title</label>
                <input
                  type="text"
                  value={announcementData.title}
                  onChange={(e) => setAnnouncementData({ ...announcementData, title: e.target.value })}
                  placeholder="e.g., New Hint for Challenge 3"
                  required
                />
              </div>

              <div className="form-group">
                <label>Message</label>
                <textarea
                  value={announcementData.message}
                  onChange={(e) => setAnnouncementData({ ...announcementData, message: e.target.value })}
                  rows="4"
                  placeholder="Enter your announcement or hint here..."
                  required
                />
              </div>

              <div className="form-group">
                <label>Priority Level</label>
                <select
                  value={announcementData.priority}
                  onChange={(e) => setAnnouncementData({ ...announcementData, priority: e.target.value })}
                  required
                >
                  <option value="low">Low - General info</option>
                  <option value="normal">Normal - Standard hint</option>
                  <option value="high">High - Important hint</option>
                  <option value="urgent">Urgent - Critical update</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                  <FaBullhorn style={{ marginRight: '8px' }} />Post Announcement
                </button>
                <button 
                  type="button" 
                  onClick={() => setShowAnnouncementModal(false)} 
                  className="btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{editingChallenge ? 'Edit Challenge' : 'Create New Challenge'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Challenge Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                  placeholder="Detailed description of the challenge..."
                  required
                />
              </div>

              <div className="form-group">
                <label>Difficulty</label>
                <select
                  value={formData.difficulty}
                  onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                  required
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="expert">Expert</option>
                </select>
              </div>

              <div className="form-group">
                <label>Key/Flag Value</label>
                <input
                  type="text"
                  value={formData.keyValue}
                  onChange={(e) => setFormData({ ...formData, keyValue: e.target.value })}
                  placeholder="FLAG{example_flag}"
                  required
                />
              </div>

              <div className="form-group">
                <label>Points</label>
                <input
                  type="number"
                  value={formData.points}
                  onChange={(e) => setFormData({ ...formData, points: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Location/Category</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., /api/hidden/endpoint"
                  required
                />
              </div>

              <div className="form-group">
                <label>Hint</label>
                <textarea
                  value={formData.hint}
                  onChange={(e) => setFormData({ ...formData, hint: e.target.value })}
                  rows="3"
                  placeholder="Provide a helpful hint..."
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>File Attachments & Links</span>
                  <button 
                    type="button" 
                    onClick={addFileLink}
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '12px', marginBottom: '8px' }}
                  >
                    <FaPlus style={{ marginRight: '5px' }} />Add File/Link
                  </button>
                </label>
                {fileLinks.map((link, index) => (
                  <div key={index} style={{ 
                    display: 'flex', 
                    gap: '8px', 
                    marginBottom: '10px',
                    padding: '12px',
                    background: 'rgba(0, 0, 0, 0.2)',
                    borderRadius: '6px',
                    border: '1px solid rgba(255, 255, 255, 0.05)'
                  }}>
                    <div style={{ flex: '0 0 35%' }}>
                      <input
                        type="text"
                        placeholder="File name (e.g., hints.txt)"
                        value={link.name}
                        onChange={(e) => updateFileLink(index, 'name', e.target.value)}
                        style={{ marginBottom: '0' }}
                      />
                    </div>
                    <div style={{ flex: '1' }}>
                      <input
                        type="url"
                        placeholder="URL (e.g., https://example.com/file.pdf)"
                        value={link.url}
                        onChange={(e) => updateFileLink(index, 'url', e.target.value)}
                        style={{ marginBottom: '0' }}
                      />
                    </div>
                    {fileLinks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFileLink(index)}
                        className="btn-danger"
                        style={{ padding: '8px 12px', minWidth: 'auto' }}
                      >
                        <FaTrash />
                      </button>
                    )}
                  </div>
                ))}
                <small style={{ color: '#95a5a6', fontSize: '12px', marginTop: '5px', display: 'block' }}>
                  Add downloadable files, documentation links, or any resources for this challenge
                </small>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    style={{ width: 'auto' }}
                  />
                  Active Challenge
                </label>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                  {editingChallenge ? 'Update' : 'Create'}
                </button>
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)} 
                  className="btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Alert Modal */}
      {customAlert.show && (
        <div className="modal-overlay" onClick={() => setCustomAlert({ show: false, message: '', type: 'error' })}>
          <div className="custom-alert-modal" onClick={(e) => e.stopPropagation()}>
            <div className={`alert-icon alert-${customAlert.type}`}>
              {customAlert.type === 'error' ? '⚠️' : '✓'}
            </div>
            <div className="alert-message">{customAlert.message}</div>
            <button 
              onClick={() => setCustomAlert({ show: false, message: '', type: 'error' })} 
              className="btn-primary"
              style={{ marginTop: '20px', width: '100%' }}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Custom Confirm Dialog */}
      {confirmDialog.show && (
        <div className="modal-overlay" onClick={() => setConfirmDialog({ show: false, message: '', onConfirm: null })}>
          <div className="custom-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon">⚠️</div>
            <div className="confirm-message">{confirmDialog.message}</div>
            <div className="confirm-buttons">
              <button 
                onClick={() => {
                  if (confirmDialog.onConfirm) confirmDialog.onConfirm();
                }} 
                className="btn-danger"
              >
                OK
              </button>
              <button 
                onClick={() => setConfirmDialog({ show: false, message: '', onConfirm: null })} 
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
