const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// User Schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  isVerified: { type: Boolean, default: false },
  onboardingCompleted: { type: Boolean, default: false },
  profile: {
    demographics: {
      fullName: String,
      age: Number,
      gender: String,
      height_cm: Number,
      weight_kg: Number,
    },
    medical_history: {
      diabetes: Boolean,
      hypertension: Boolean,
      cardiac_issues: Boolean,
      stroke: Boolean,
      respiratory_disease: Boolean,
      chronic_kidney_disease: Boolean,
      cancer: Boolean,
      neurological_conditions: Boolean,
      allergies: [String],
    },
    lifestyle: {
      smoking: String,
      alcohol: String,
      physical_activity: String,
      diet: String,
    },
    medications: [String],
    womens_health: {
      menstrual_cycle: String,
      pregnancy_history: String,
      contraception: String,
      menopause: Boolean,
    },
  },
  createdAt: { type: Date, default: Date.now },
});

// Chat Schema
const chatSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  messages: [{
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: String,
    images: [String], // Array of image URLs
    timestamp: { type: Date, default: Date.now },
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// OTP Schema
const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  otp: { type: String, required: true },
  expiresAt: { type: Date, default: Date.now, expires: 600 }, // 10 minutes
});

const User = mongoose.model('User', userSchema);
const Chat = mongoose.model('Chat', chatSchema);
const OTP = mongoose.model('OTP', otpSchema);

// Create test account (Ethereal)
async function createTestTransporter() {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS, // or app password
    },
  });
  return transporter;
}

// Generate OTP
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// Send OTP email
const sendOTPEmail = async (email,otp) => {
  const transporter = await createTestTransporter();

  const mailOptions = {
    from: '"Medical AI" <no-reply@medicalai.com>',
    to: email,
    subject: 'Medical AI - Login OTP',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Medical AI Login</h2>
        <p>Your login OTP is:</p>
        <div style="background-color: #f3f4f6; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 3px; margin: 20px 0;">
          ${otp}
        </div>
        <p>This OTP will expire in 10 minutes.</p>
        <p>If you didn't request this OTP, please ignore this email.</p>
      </div>
    `,
  };

  const info = await transporter.sendMail(mailOptions);

  console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
  return otp;
};

// Routes

// Send OTP
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const otp = generateOTP();
    
    // Delete any existing OTPs for this email
    await OTP.deleteMany({ email });

    // before all
    const before_all = await OTP.find({ email , otp });
    console.log("Before creating new OTPs:", before_all);
    
    // Save new OTP
    await OTP.create({ email, otp });

    // after all
    const after_all = await OTP.find({ email , otp });
    console.log("After creating new OTPs:", after_all);
    
    // Send OTP email
    await sendOTPEmail(email, otp);
    
    res.json({ message: 'OTP sent successfully' });
  } catch (error) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Verify OTP and login
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    
    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    // Check if OTP exists and is valid
    const otpDoc = await OTP.findOne({ email, otp });
    if (!otpDoc) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    // list all 
    const allOtps = await OTP.find({ email , otp });
    console.log("All OTPs for email:", allOtps);

    // Delete the used OTP
    await OTP.deleteOne({ email, otp });

    // Find or create user
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ email, isVerified: true });
    } else {
      user.isVerified = true;
      await user.save();
    }

    // Generate JWT token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        onboardingCompleted: user.onboardingCompleted,
        profile: user.profile,
      },
    });
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// Middleware to authenticate JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret', (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.userId = decoded.userId;
    next();
  });
};

// Complete onboarding
app.post('/api/user/onboarding', authenticateToken, async (req, res) => {
  try {
    const { profile } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.userId,
      { 
        profile,
        onboardingCompleted: true 
      },
      { new: true }
    );

    res.json({
      message: 'Onboarding completed successfully',
      user: {
        id: user._id,
        email: user.email,
        onboardingCompleted: user.onboardingCompleted,
        profile: user.profile,
      },
    });
  } catch (error) {
    console.error('Error completing onboarding:', error);
    res.status(500).json({ error: 'Failed to complete onboarding' });
  }
});

// Get user profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-__v');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user._id,
      email: user.email,
      onboardingCompleted: user.onboardingCompleted,
      profile: user.profile,
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Dummy AI processing function
// Based on the morphology, distribution, and clinical presentation of this cutaneous lesion, what is the most likely diagnosis, differential diagnoses, and recommended management plan?

const processWithAI = async (query, imageUrls, userProfile) => {
  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 1000));

  const skinResponse = `
# Dermatology AI Assessment

**Clinical Query:** "${query}"

**Patient Profile Considered:** 
- Age: ${userProfile?.age || 'N/A'}, Sex: ${userProfile?.sex || 'N/A'}
- Relevant history: ${userProfile?.medical_history?.diabetes ? 'Diabetic' : 'Non-diabetic'}, ${userProfile?.medical_history?.hypertension ? 'Hypertensive' : 'Normotensive'}
- Lifestyle factors: ${userProfile?.lifestyle?.smoking === 'Yes' ? 'Smoker' : 'Non-smoker'}, Physical activity: ${userProfile?.lifestyle?.physical_activity || 'moderate'}

**Morphological Assessment:**
- Lesion type: ${query.includes('rash') ? 'erythematous, scaly maculopapular eruption' : 'well-demarcated hyperpigmented macule'}
- Distribution: ${query.includes('rash') ? 'localized to flexural surfaces, suggesting possible eczema or tinea corporis' : 'isolated, no satellite lesions'}
- Other observations: Mild excoriation noted, no ulceration or discharge.

**Differential Diagnosis:**
1. **Primary considerations:** Atopic dermatitis, tinea corporis, contact dermatitis
2. **Secondary considerations:** Psoriasis, lichen planus, drug eruption

**Recommended Management:**
- Maintain strict hygiene and avoid irritants.
- Topical therapy: Low- to mid-potency corticosteroid or antifungal cream depending on clinical evolution.
- Symptomatic relief: Emollients to restore skin barrier, antihistamines if pruritus is significant.
- Diagnostic confirmation: KOH prep or skin scraping if fungal infection suspected; consider biopsy for atypical lesions.
- Follow-up: Reassess in 2–3 weeks or sooner if worsening.

⚠️ **Important:** This AI-generated assessment is intended for educational purposes and does not substitute for in-person medical evaluation. Definitive diagnosis requires examination by a licensed dermatologist.

`;

  return skinResponse.trim();
};


// Send message to AI
app.post('/api/chat/message', authenticateToken, async (req, res) => {
  try {
    const { message, images = [] } = req.body;
    
    if (!message && images.length === 0) {
      return res.status(400).json({ error: 'Message or images required' });
    }

    // Get user profile for context
    const user = await User.findById(req.userId);
    
    // Find or create chat for this user
    let chat = await Chat.findOne({ userId: req.userId });
    if (!chat) {
      chat = await Chat.create({ userId: req.userId, messages: [] });
    }

    // Add user message to chat
    chat.messages.push({
      role: 'user',
      content: message,
      images: images,
      timestamp: new Date(),
    });

    // Process with AI (dummy function)
    const aiResponse = await processWithAI(message, images, user.profile);

    // Add AI response to chat
    chat.messages.push({
      role: 'assistant',
      content: aiResponse,
      images: [],
      timestamp: new Date(),
    });

    chat.updatedAt = new Date();
    await chat.save();

    res.json({
      message: 'Message processed successfully',
      response: aiResponse,
      chatId: chat._id,
    });
  } catch (error) {
    console.error('Error processing message:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

// Get chat history
app.get('/api/chat/history', authenticateToken, async (req, res) => {
  try {
    const chat = await Chat.findOne({ userId: req.userId });
    
    if (!chat) {
      return res.json({ messages: [] });
    }

    res.json({
      chatId: chat._id,
      messages: chat.messages,
    });
  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// Clear chat history
app.delete('/api/chat/history', authenticateToken, async (req, res) => {
  try {
    await Chat.findOneAndUpdate(
      { userId: req.userId },
      { messages: [], updatedAt: new Date() }
    );

    res.json({ message: 'Chat history cleared successfully' });
  } catch (error) {
    console.error('Error clearing chat history:', error);
    res.status(500).json({ error: 'Failed to clear chat history' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Medical AI API is running' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;