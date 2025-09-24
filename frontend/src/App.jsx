import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Send, Upload, X, User, LogOut, Trash2, Camera, FileText, Sun, Moon } from 'lucide-react';

// Supabase configuration
const supabaseUrl = "https://xwfrikjvjjeeoupzmxqn.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh3ZnJpa2p2amplZW91cHpteHFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg3MjE0NDUsImV4cCI6MjA3NDI5NzQ0NX0.hUupeBmkclAoxYDThJCSPswTvneLReNMC8vQLqNKdLI";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const API_BASE_URL = 'http://localhost:5000/api';

const MedicalAIApp = () => {
  const [currentStep, setCurrentStep] = useState('login'); // login, onboarding, chat
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // Auth states
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  
  // Onboarding states
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [profile, setProfile] = useState({
    demographics: {
      fullName: '',
      age: '',
      gender: '',
      height_cm: '',
      weight_kg: ''
    },
    medical_history: {
      diabetes: false,
      hypertension: false,
      cardiac_issues: false,
      stroke: false,
      respiratory_disease: false,
      chronic_kidney_disease: false,
      cancer: false,
      neurological_conditions: false,
      allergies: []
    },
    lifestyle: {
      smoking: '',
      alcohol: '',
      physical_activity: '',
      diet: ''
    },
    medications: [],
    womens_health: null
  });
  
  // Chat states
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // Dark mode toggle with space bar
  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.code === 'Space' && event.target.tagName !== 'INPUT' && event.target.tagName !== 'TEXTAREA') {
        event.preventDefault();
        setIsDarkMode(!isDarkMode);
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [isDarkMode]);

  useEffect(() => {
    if (token) {
      fetchUserProfile();
    }
  }, [token]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchUserProfile = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/user/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        
        if (userData.onboardingCompleted) {
          setCurrentStep('chat');
          fetchChatHistory();
        } else {
          setCurrentStep('onboarding');
        }
      } else {
        logout();
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      logout();
    }
  };

  const fetchChatHistory = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/chat/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('Error fetching chat history:', error);
    }
  };

  const sendOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const response = await fetch(`${API_BASE_URL}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      
      if (response.ok) {
        setOtpSent(true);
        alert('OTP sent to your email!');
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to send OTP');
      }
    } catch (error) {
      alert('Network error. Please try again.');
    }
    
    setLoading(false);
  };

  const verifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      });
      
      if (response.ok) {
        const data = await response.json();
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('token', data.token);
        
        if (data.user.onboardingCompleted) {
          setCurrentStep('chat');
          fetchChatHistory();
        } else {
          setCurrentStep('onboarding');
        }
      } else {
        const error = await response.json();
        alert(error.error || 'Invalid OTP');
      }
    } catch (error) {
      alert('Network error. Please try again.');
    }
    
    setLoading(false);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setCurrentStep('login');
    setMessages([]);
    localStorage.removeItem('token');
    setEmail('');
    setOtp('');
    setOtpSent(false);
  };

  const uploadImage = async (file) => {
    try {
      const fileName = `${Date.now()}_${file.name}`;
      const { data, error } = await supabase.storage
        .from('minor')
        .upload(fileName, file);

      if (error) throw error;

      const { data: publicUrl } = supabase.storage
        .from('minor')
        .getPublicUrl(fileName);

      return publicUrl.publicUrl;
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    setLoading(true);
    
    try {
      const uploadedImages = [];
      for (const file of files) {
        if (file.type.startsWith('image/')) {
          const url = await uploadImage(file);
          uploadedImages.push({ url, name: file.name });
        }
      }
      setSelectedImages([...selectedImages, ...uploadedImages]);
    } catch (error) {
      alert('Failed to upload images');
    }
    
    setLoading(false);
  };

  const removeImage = (index) => {
    setSelectedImages(selectedImages.filter((_, i) => i !== index));
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() && selectedImages.length === 0) return;

    const imageUrls = selectedImages.map(img => img.url);
    const newMessage = {
      role: 'user',
      content: inputMessage,
      images: imageUrls,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newMessage]);
    setInputMessage('');
    setSelectedImages([]);
    setIsTyping(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: inputMessage,
          images: imageUrls
        })
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.response,
          images: [],
          timestamp: new Date()
        }]);
      } else {
        throw new Error('Failed to send message');
      }
    } catch (error) {
      alert('Failed to send message');
    }

    setIsTyping(false);
  };

  const clearChat = async () => {
    if (confirm('Are you sure you want to clear chat history?')) {
      try {
        const response = await fetch(`${API_BASE_URL}/chat/history`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (response.ok) {
          setMessages([]);
        }
      } catch (error) {
        alert('Failed to clear chat');
      }
    }
  };

  const completeOnboarding = async () => {
    setLoading(true);
    
    try {
      const response = await fetch(`${API_BASE_URL}/user/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ profile })
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        setCurrentStep('chat');
      } else {
        throw new Error('Failed to complete onboarding');
      }
    } catch (error) {
      alert('Failed to complete onboarding');
    }
    
    setLoading(false);
  };

  // Render Markdown with proper color classes
  const renderMarkdown = (content) => {
    const textColor = isDarkMode ? 'text-gray-100' : 'text-gray-800';
    const headingColor = isDarkMode ? 'text-blue-300' : 'text-blue-600';
    const subHeadingColor = isDarkMode ? 'text-blue-400' : 'text-blue-500';
    const warningBg = isDarkMode ? 'bg-yellow-900 border-yellow-600' : 'bg-yellow-100 border-yellow-500';
    const warningText = isDarkMode ? 'text-yellow-200' : 'text-yellow-800';

    return content
      .replace(/^# (.*$)/gm, `<h1 class="text-2xl font-bold mb-4 ${headingColor}">$1</h1>`)
      .replace(/^## (.*$)/gm, `<h2 class="text-xl font-semibold mb-3 ${subHeadingColor}">$1</h2>`)
      .replace(/^### (.*$)/gm, `<h3 class="text-lg font-medium mb-2 ${textColor}">$1</h3>`)
      .replace(/^\* (.*$)/gm, `<li class="ml-4 mb-1 ${textColor}">• $1</li>`)
      .replace(/^\d+\. (.*$)/gm, `<li class="ml-4 mb-1 list-decimal ${textColor}">$1</li>`)
      .replace(/\*\*(.*?)\*\*/g, `<strong class="font-semibold ${textColor}">$1</strong>`)
      .replace(/\*(.*?)\*/g, `<em class="italic ${textColor}">$1</em>`)
      .replace(/⚠️ \*\*(.*?)\*\*/g, `<div class="${warningBg} border-l-4 p-4 my-4"><strong class="${warningText}">⚠️ $1</strong></div>`)
      .replace(/---/g, `<hr class="my-4 ${isDarkMode ? 'border-gray-600' : 'border-gray-300'}">`)
      .replace(/\n/g, '<br>');
  };

  // Theme classes
  const themeClasses = {
    bg: isDarkMode ? 'bg-gray-900' : 'bg-gradient-to-br from-blue-50 to-indigo-100',
    cardBg: isDarkMode ? 'bg-gray-800' : 'bg-white',
    text: isDarkMode ? 'text-gray-100' : 'text-gray-800',
    textSecondary: isDarkMode ? 'text-gray-300' : 'text-gray-600',
    textMuted: isDarkMode ? 'text-gray-400' : 'text-gray-500',
    input: isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-100 placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500',
    inputFocus: isDarkMode ? 'focus:ring-blue-400 focus:border-blue-400' : 'focus:ring-blue-500 focus:border-blue-500',
    button: isDarkMode ? 'bg-blue-600 hover:bg-blue-700' : 'bg-blue-600 hover:bg-blue-700',
    buttonSecondary: isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-100' : 'bg-gray-100 hover:bg-gray-200 text-gray-600',
    border: isDarkMode ? 'border-gray-700' : 'border-gray-200',
    sidebar: isDarkMode ? 'bg-gray-800' : 'bg-white',
    chatBg: isDarkMode ? 'bg-gray-900' : 'bg-gray-100',
    messageBg: isDarkMode ? 'bg-gray-700' : 'bg-white'
  };

  if (currentStep === 'login') {
    return (
      <div className={`min-h-screen ${themeClasses.bg} flex items-center justify-center p-4`}>
        {/* Theme Toggle */}
        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          className={`fixed top-4 right-4 p-3 rounded-full ${themeClasses.cardBg} ${themeClasses.text} shadow-lg hover:shadow-xl transition-all`}
        >
          {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <div className={`${themeClasses.cardBg} rounded-2xl shadow-xl p-8 w-full max-w-md`}>
          <div className="text-center mb-8">
            <div className="bg-blue-600 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <FileText className="text-white w-8 h-8" />
            </div>
            <h1 className={`text-3xl font-bold ${themeClasses.text} mb-2`}>Medical AI</h1>
            <p className={themeClasses.textSecondary}>Your personal health assistant</p>
          </div>

          {!otpSent ? (
            <form onSubmit={sendOTP} className="space-y-6">
              <div>
                <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter your email"
                  className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className={`w-full ${themeClasses.button} text-white py-3 rounded-lg font-medium disabled:opacity-50 transition-colors`}
              >
                {loading ? 'Sending...' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOTP} className="space-y-6">
              <div>
                <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>
                  Enter OTP
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  className={`w-full px-4 py-3 border rounded-lg text-center text-2xl tracking-widest ${themeClasses.input} ${themeClasses.inputFocus}`}
                  placeholder="000000"
                  maxLength={6}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className={`w-full ${themeClasses.textSecondary} py-2 text-sm hover:underline`}
              >
                Back to email
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (currentStep === 'onboarding') {
    const onboardingSteps = [
      // Demographics
      <div key="demographics" className="space-y-4">
        <h2 className={`text-2xl font-bold ${themeClasses.text} mb-6`}>Basic Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Full Name"
            value={profile.demographics.fullName}
            onChange={(e) => setProfile({
              ...profile,
              demographics: { ...profile.demographics, fullName: e.target.value }
            })}
            className={`px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
          />
          <input
            type="number"
            placeholder="Weight (kg)"
            value={profile.demographics.weight_kg}
            onChange={(e) => setProfile({
              ...profile,
              demographics: { ...profile.demographics, weight_kg: e.target.value }
            })}
            className={`px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
          />
        </div>
      </div>,

      // Medical History
      <div key="medical" className="space-y-4">
        <h2 className={`text-2xl font-bold ${themeClasses.text} mb-6`}>Medical History</h2>
        <div className="space-y-4">
          {[
            { key: 'diabetes', label: 'Do you have diabetes?' },
            { key: 'hypertension', label: 'Do you have hypertension (high blood pressure)?' },
            { key: 'cardiac_issues', label: 'Do you have cardiac issues?' },
            { key: 'stroke', label: 'Any history of stroke?' },
            { key: 'respiratory_disease', label: 'Any respiratory disease (asthma, COPD)?' },
            { key: 'chronic_kidney_disease', label: 'Do you have chronic kidney disease?' },
            { key: 'cancer', label: 'Do you have cancer or history of cancer?' },
            { key: 'neurological_conditions', label: 'Any neurological conditions?' }
          ].map(({ key, label }) => (
            <div key={key} className={`flex items-center justify-between p-4 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-50'} rounded-lg`}>
              <label className={`text-sm font-medium ${themeClasses.text}`}>{label}</label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name={key}
                    checked={profile.medical_history[key] === true}
                    onChange={() => setProfile({
                      ...profile,
                      medical_history: { ...profile.medical_history, [key]: true }
                    })}
                    className="mr-2"
                  />
                  <span className={themeClasses.text}>Yes</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name={key}
                    checked={profile.medical_history[key] === false}
                    onChange={() => setProfile({
                      ...profile,
                      medical_history: { ...profile.medical_history, [key]: false }
                    })}
                    className="mr-2"
                  />
                  <span className={themeClasses.text}>No</span>
                </label>
              </div>
            </div>
          ))}
          <div className="mt-4">
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>
              Allergies (comma separated)
            </label>
            <input
              type="text"
              placeholder="e.g., penicillin, latex, peanuts"
              value={profile.medical_history.allergies.join(', ')}
              onChange={(e) => setProfile({
                ...profile,
                medical_history: { 
                  ...profile.medical_history, 
                  allergies: e.target.value.split(',').map(a => a.trim()).filter(a => a)
                }
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            />
          </div>
        </div>
      </div>,

      // Lifestyle
      <div key="lifestyle" className="space-y-4">
        <h2 className={`text-2xl font-bold ${themeClasses.text} mb-6`}>Lifestyle Factors</h2>
        <div className="space-y-4">
          <div>
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Do you smoke?</label>
            <select
              value={profile.lifestyle.smoking}
              onChange={(e) => setProfile({
                ...profile,
                lifestyle: { ...profile.lifestyle, smoking: e.target.value }
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            >
              <option value="">Select option</option>
              <option value="No">No</option>
              <option value="Yes">Yes</option>
              <option value="Former smoker">Former smoker</option>
            </select>
          </div>
          
          <div>
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Do you drink alcohol?</label>
            <select
              value={profile.lifestyle.alcohol}
              onChange={(e) => setProfile({
                ...profile,
                lifestyle: { ...profile.lifestyle, alcohol: e.target.value }
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            >
              <option value="">Select option</option>
              <option value="No">No</option>
              <option value="Occasional">Occasional</option>
              <option value="Regular">Regular</option>
              <option value="Heavy">Heavy</option>
            </select>
          </div>

          <div>
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Physical activity level</label>
            <select
              value={profile.lifestyle.physical_activity}
              onChange={(e) => setProfile({
                ...profile,
                lifestyle: { ...profile.lifestyle, physical_activity: e.target.value }
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            >
              <option value="">Select option</option>
              <option value="Sedentary">Sedentary</option>
              <option value="Moderate">Moderate</option>
              <option value="Active">Active</option>
            </select>
          </div>

          <div>
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Diet type</label>
            <select
              value={profile.lifestyle.diet}
              onChange={(e) => setProfile({
                ...profile,
                lifestyle: { ...profile.lifestyle, diet: e.target.value }
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            >
              <option value="">Select option</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-vegetarian">Non-vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Keto">Keto</option>
              <option value="Low-salt">Low-salt</option>
            </select>
          </div>

          <div>
            <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>
              Current medications (comma separated)
            </label>
            <input
              type="text"
              placeholder="e.g., Metformin, Amlodipine"
              value={profile.medications.join(', ')}
              onChange={(e) => setProfile({
                ...profile,
                medications: e.target.value.split(',').map(m => m.trim()).filter(m => m)
              })}
              className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
            />
          </div>
        </div>
      </div>,

      // Women's Health (only if female)
      ...(profile.demographics.gender === 'Female' ? [
        <div key="womens" className="space-y-4">
          <h2 className={`text-2xl font-bold ${themeClasses.text} mb-6`}>Women's Health</h2>
          <div className="space-y-4">
            <div>
              <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Menstrual cycle regularity</label>
              <select
                value={profile.womens_health?.menstrual_cycle || ''}
                onChange={(e) => setProfile({
                  ...profile,
                  womens_health: { 
                    ...profile.womens_health, 
                    menstrual_cycle: e.target.value 
                  }
                })}
                className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
              >
                <option value="">Select option</option>
                <option value="Regular">Regular</option>
                <option value="Irregular">Irregular</option>
                <option value="Not applicable">Not applicable</option>
              </select>
            </div>

            <div>
              <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Pregnancy history</label>
              <select
                value={profile.womens_health?.pregnancy_history || ''}
                onChange={(e) => setProfile({
                  ...profile,
                  womens_health: { 
                    ...profile.womens_health, 
                    pregnancy_history: e.target.value 
                  }
                })}
                className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
              >
                <option value="">Select option</option>
                <option value="Never pregnant">Never pregnant</option>
                <option value="Previous pregnancies">Previous pregnancies</option>
                <option value="Currently pregnant">Currently pregnant</option>
              </select>
            </div>

            <div>
              <label className={`block text-sm font-medium ${themeClasses.text} mb-2`}>Contraception method</label>
              <select
                value={profile.womens_health?.contraception || ''}
                onChange={(e) => setProfile({
                  ...profile,
                  womens_health: { 
                    ...profile.womens_health, 
                    contraception: e.target.value 
                  }
                })}
                className={`w-full px-4 py-3 border rounded-lg ${themeClasses.input} ${themeClasses.inputFocus}`}
              >
                <option value="">Select option</option>
                <option value="None">None</option>
                <option value="Birth control pills">Birth control pills</option>
                <option value="IUD">IUD</option>
                <option value="Condoms">Condoms</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="menopause"
                checked={profile.womens_health?.menopause || false}
                onChange={(e) => setProfile({
                  ...profile,
                  womens_health: { 
                    ...profile.womens_health, 
                    menopause: e.target.checked 
                  }
                })}
                className="mr-3"
              />
              <label htmlFor="menopause" className={`text-sm font-medium ${themeClasses.text}`}>
                Post-menopause
              </label>
            </div>
          </div>
        </div>
      ] : [])
    ];

    return (
      <div className={`min-h-screen ${themeClasses.bg} p-4`}>
        {/* Theme Toggle */}
        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          className={`fixed top-4 right-4 p-3 rounded-full ${themeClasses.cardBg} ${themeClasses.text} shadow-lg hover:shadow-xl transition-all z-50`}
        >
          {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <div className="max-w-2xl mx-auto">
          <div className={`${themeClasses.cardBg} rounded-2xl shadow-xl p-8`}>
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h1 className={`text-3xl font-bold ${themeClasses.text}`}>Complete Your Profile</h1>
                <button
                  onClick={logout}
                  className={`${themeClasses.textMuted} hover:text-red-500 transition-colors`}
                >
                  <LogOut className="w-6 h-6" />
                </button>
              </div>
              <div className={`w-full ${isDarkMode ? 'bg-gray-700' : 'bg-gray-200'} rounded-full h-2`}>
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((onboardingStep + 1) / onboardingSteps.length) * 100}%` }}
                ></div>
              </div>
              <p className={`text-sm ${themeClasses.textSecondary} mt-2`}>
                Step {onboardingStep + 1} of {onboardingSteps.length}
              </p>
            </div>

            {onboardingSteps[onboardingStep]}

            <div className="flex justify-between mt-8">
              <button
                onClick={() => setOnboardingStep(Math.max(0, onboardingStep - 1))}
                disabled={onboardingStep === 0}
                className={`px-6 py-3 border ${themeClasses.border} rounded-lg ${themeClasses.textSecondary} disabled:opacity-50 hover:${isDarkMode ? 'bg-gray-700' : 'bg-gray-50'} transition-colors`}
              >
                Previous
              </button>
              
              {onboardingStep === onboardingSteps.length - 1 ? (
                <button
                  onClick={completeOnboarding}
                  disabled={loading}
                  className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Completing...' : 'Complete Setup'}
                </button>
              ) : (
                <button
                  onClick={() => setOnboardingStep(Math.min(onboardingSteps.length - 1, onboardingStep + 1))}
                  className={`px-6 py-3 ${themeClasses.button} text-white rounded-lg transition-colors`}
                >
                  Next
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Chat Interface
  return (
    <div className={`flex h-screen ${themeClasses.chatBg}`}>
      {/* Theme Toggle */}
      <button
        onClick={() => setIsDarkMode(!isDarkMode)}
        className={`fixed top-4 right-4 p-3 rounded-full ${themeClasses.cardBg} ${themeClasses.text} shadow-lg hover:shadow-xl transition-all z-50`}
      >
        {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>

      {/* Sidebar */}
      <div className={`w-80 ${themeClasses.sidebar} shadow-lg flex flex-col`}>
        <div className={`p-4 border-b ${themeClasses.border}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-blue-600 rounded-full w-10 h-10 flex items-center justify-center">
                <FileText className="text-white w-5 h-5" />
              </div>
              <div>
                <h1 className={`font-bold text-lg ${themeClasses.text}`}>Medical AI</h1>
                <p className={`text-xs ${themeClasses.textMuted}`}>{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className={`${themeClasses.textMuted} hover:text-red-500 transition-colors`}
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 p-4">
          <div className="space-y-4">
            <div className={`${isDarkMode ? 'bg-blue-900' : 'bg-blue-50'} rounded-lg p-4`}>
              <h3 className={`font-medium ${isDarkMode ? 'text-blue-200' : 'text-blue-900'} mb-2`}>Profile Summary</h3>
              <div className={`text-sm ${isDarkMode ? 'text-blue-300' : 'text-blue-700'} space-y-1`}>
                <p>Age: {user?.profile?.demographics?.age || 'N/A'}</p>
                <p>Gender: {user?.profile?.demographics?.gender || 'N/A'}</p>
                <p>Conditions: {user?.profile?.medical_history ? 
                  Object.entries(user.profile.medical_history)
                    .filter(([key, value]) => value === true && key !== 'allergies')
                    .map(([key]) => key.replace('_', ' '))
                    .join(', ') || 'None'
                  : 'None'
                }</p>
              </div>
            </div>

            <button
              onClick={clearChat}
              className={`w-full flex items-center justify-center space-x-2 ${isDarkMode ? 'bg-red-900 text-red-300 hover:bg-red-800' : 'bg-red-50 text-red-600 hover:bg-red-100'} p-3 rounded-lg transition-colors`}
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Chat History</span>
            </button>
          </div>
        </div>

        <div className={`p-4 border-t ${themeClasses.border} text-center`}>
          <p className={`text-xs ${themeClasses.textMuted}`}>
            ⚠️ Always consult a healthcare professional for medical advice
          </p>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <div className={`${isDarkMode ? 'bg-blue-900' : 'bg-blue-100'} rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4`}>
                <Camera className={`${isDarkMode ? 'text-blue-300' : 'text-blue-600'} w-8 h-8`} />
              </div>
              <h3 className={`text-xl font-semibold ${themeClasses.text} mb-2`}>Welcome to Medical AI</h3>
              <p className={`${themeClasses.textSecondary} max-w-md mx-auto`}>
                Ask me about your health concerns, upload medical images like MRI scans or photos of symptoms, 
                and get AI-powered insights based on your medical profile.
              </p>
            </div>
          ) : (
            messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-4xl ${message.role === 'user' ? 'bg-blue-600 text-white' : themeClasses.messageBg} rounded-2xl p-4 shadow-sm`}>
                  {message.images && message.images.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {message.images.map((imageUrl, imgIndex) => (
                        <img
                          key={imgIndex}
                          src={imageUrl}
                          alt={`Uploaded ${imgIndex + 1}`}
                          className="rounded-lg max-h-40 object-cover"
                        />
                      ))}
                    </div>
                  )}
                  {message.content && (
                    <div 
                      className={`${message.role === 'assistant' ? 'prose prose-sm max-w-none' : ''} ${message.role === 'user' ? 'text-white' : themeClasses.text}`}
                      dangerouslySetInnerHTML={{ 
                        __html: message.role === 'assistant' ? renderMarkdown(message.content) : message.content 
                      }}
                    />
                  )}
                  <p className={`text-xs ${message.role === 'user' ? 'text-blue-100' : themeClasses.textMuted} mt-2`}>
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))
          )}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className={`${themeClasses.messageBg} rounded-2xl p-4 shadow-sm`}>
                <div className="flex space-x-2">
                  <div className={`w-2 h-2 ${isDarkMode ? 'bg-gray-400' : 'bg-gray-400'} rounded-full animate-bounce`}></div>
                  <div className={`w-2 h-2 ${isDarkMode ? 'bg-gray-400' : 'bg-gray-400'} rounded-full animate-bounce`} style={{ animationDelay: '0.1s' }}></div>
                  <div className={`w-2 h-2 ${isDarkMode ? 'bg-gray-400' : 'bg-gray-400'} rounded-full animate-bounce`} style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Area */}
        <div className={`border-t ${themeClasses.border} ${themeClasses.sidebar} p-4`}>
          {selectedImages.length > 0 && (
            <div className="mb-4">
              <div className="flex flex-wrap gap-2">
                {selectedImages.map((image, index) => (
                  <div key={index} className="relative">
                    <img
                      src={image.url}
                      alt={image.name}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                    <button
                      onClick={() => removeImage(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={sendMessage} className="flex items-end space-x-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className={`${themeClasses.buttonSecondary} p-3 rounded-xl transition-colors disabled:opacity-50`}
            >
              <Upload className="w-5 h-5" />
            </button>
            
            <div className="flex-1">
              <textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Describe your symptoms or ask a health question..."
                className={`w-full px-4 py-3 border rounded-xl resize-none ${themeClasses.input} ${themeClasses.inputFocus}`}
                rows={1}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(e);
                  }
                }}
              />
            </div>
            
            <button
              type="submit"
              disabled={loading || (!inputMessage.trim() && selectedImages.length === 0)}
              className={`${themeClasses.button} text-white p-3 rounded-xl transition-colors disabled:opacity-50`}
            >
              <Send className="w-5 h-5" />
            </button>
          </form>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
};

export default MedicalAIApp;