import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft, 
  Settings as SettingsIcon, 
  User, 
  Shield, 
  Bell, 
  Palette,
  Languages,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  Lock,
  Mail,
  Trash2,
  Download,
  Eye,
  EyeOff,
  ChevronRight
} from 'lucide-react'

interface SettingsPageProps {
  onBackToMain?: () => void
  onChangePassword?: () => void
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onBackToMain, onChangePassword }) => {
  const [activeSection, setActiveSection] = useState<'account' | 'preferences' | 'privacy'>('account')
  const [darkMode, setDarkMode] = useState(false)
  const [language, setLanguage] = useState<'en' | 'ur'>('en')
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [notifications, setNotifications] = useState(true)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const settingsSections = [
    {
      id: 'account' as const,
      title: 'Account Settings',
      icon: User,
      description: 'Manage your account information and security'
    },
    {
      id: 'preferences' as const,
      title: 'App Preferences',
      icon: SettingsIcon,
      description: 'Customize your app experience'
    },
    {
      id: 'privacy' as const,
      title: 'Privacy & Security',
      icon: Shield,
      description: 'Control your data and privacy settings'
    }
  ]

  const handleDeleteAccount = () => {
    // Here you would typically show a confirmation modal
    console.log('Account deletion requested')
    setShowDeleteConfirm(false)
  }

  return (
    <div className="min-h-screen bg-[#FBFCFF]">
      {/* Header with Back Button */}
      <header className="bg-white/95 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50 h-16">
        {/* Left Section - Back Button and Title - Full Window Left */}
        <div className="absolute left-6 top-1/2 transform -translate-y-1/2 flex items-center space-x-4">
          {/* Back Button */}
          <motion.button
            onClick={onBackToMain}
            className="flex items-center space-x-2 px-4 py-2 text-gray-600 hover:text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="font-medium text-sm">Back to Home</span>
          </motion.button>
          
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-r from-[#4D69B1] to-[#3A5A9A] rounded-lg flex items-center justify-center">
              <SettingsIcon className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#272727]">Settings</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Settings Navigation */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1"
          >
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sticky top-24">
              <h2 className="text-lg font-semibold text-[#272727] mb-4">Settings</h2>
              <nav className="space-y-2">
                {settingsSections.map((section) => {
                  const Icon = section.icon
                  return (
                    <motion.button
                      key={section.id}
                      onClick={() => setActiveSection(section.id)}
                      className={`w-full flex items-center space-x-3 px-3 py-3 rounded-lg transition-colors text-left ${
                        activeSection === section.id
                          ? 'bg-[#4D69B1]/10 text-[#4D69B1] border border-[#4D69B1]/20'
                          : 'text-gray-600 hover:bg-gray-50'
                      }`}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Icon className="w-5 h-5" />
                      <div>
                        <p className="font-medium text-sm">{section.title}</p>
                        <p className="text-xs text-gray-500">{section.description}</p>
                      </div>
                    </motion.button>
                  )
                })}
              </nav>
            </div>
          </motion.div>

          {/* Settings Content */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-3"
          >
            <AnimatePresence mode="wait">
              {/* Account Settings */}
              {activeSection === 'account' && (
                <motion.div
                  key="account"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
                >
                  <h3 className="text-xl font-semibold text-[#272727] mb-6 flex items-center space-x-2">
                    <User className="w-6 h-6 text-[#4D69B1]" />
                    <span>Account Settings</span>
                  </h3>

                  <div className="space-y-6">
                    {/* Change Password */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                            <Lock className="w-5 h-5 text-red-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Change Password</h4>
                            <p className="text-sm text-gray-500">Update your account password</p>
                          </div>
                        </div>
                        <motion.button
                          onClick={onChangePassword}
                          className="flex items-center space-x-2 px-4 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="text-sm">Change</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Email Settings */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Mail className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Email Address</h4>
                            <p className="text-sm text-gray-500">john@example.com</p>
                          </div>
                        </div>
                        <motion.button
                          className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="text-sm">Edit</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* App Preferences */}
              {activeSection === 'preferences' && (
                <motion.div
                  key="preferences"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
                >
                  <h3 className="text-xl font-semibold text-[#272727] mb-6 flex items-center space-x-2">
                    <Palette className="w-6 h-6 text-[#4D69B1]" />
                    <span>App Preferences</span>
                  </h3>

                  <div className="space-y-6">
                    {/* Language Settings */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                            <Languages className="w-5 h-5 text-green-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Language</h4>
                            <p className="text-sm text-gray-500">Choose your preferred language</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2 bg-gray-100 rounded-lg p-1">
                          <button
                            onClick={() => setLanguage('en')}
                            className={`px-3 py-1 text-sm rounded-md transition-colors ${
                              language === 'en'
                                ? 'bg-white text-[#4D69B1] shadow-sm'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                          >
                            English
                          </button>
                          <button
                            onClick={() => setLanguage('ur')}
                            className={`px-3 py-1 text-sm rounded-md transition-colors ${
                              language === 'ur'
                                ? 'bg-white text-[#4D69B1] shadow-sm'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                          >
                            اردو
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Dark Mode */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                            {darkMode ? (
                              <Moon className="w-5 h-5 text-purple-600" />
                            ) : (
                              <Sun className="w-5 h-5 text-yellow-600" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Dark Mode</h4>
                            <p className="text-sm text-gray-500">Switch between light and dark themes</p>
                          </div>
                        </div>
                        <motion.button
                          onClick={() => setDarkMode(!darkMode)}
                          className={`relative w-12 h-6 rounded-full transition-colors ${
                            darkMode ? 'bg-[#4D69B1]' : 'bg-gray-300'
                          }`}
                          whileTap={{ scale: 0.95 }}
                        >
                          <motion.div
                            className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md"
                            animate={{ x: darkMode ? 26 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          />
                        </motion.button>
                      </div>
                    </div>

                    {/* Audio Settings */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                            {audioEnabled ? (
                              <Volume2 className="w-5 h-5 text-orange-600" />
                            ) : (
                              <VolumeX className="w-5 h-5 text-orange-600" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Audio Mode</h4>
                            <p className="text-sm text-gray-500">Enable or disable audio features</p>
                          </div>
                        </div>
                        <motion.button
                          onClick={() => setAudioEnabled(!audioEnabled)}
                          className={`relative w-12 h-6 rounded-full transition-colors ${
                            audioEnabled ? 'bg-[#4D69B1]' : 'bg-gray-300'
                          }`}
                          whileTap={{ scale: 0.95 }}
                        >
                          <motion.div
                            className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md"
                            animate={{ x: audioEnabled ? 26 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          />
                        </motion.button>
                      </div>
                    </div>

                    {/* Notifications */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Bell className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Notifications</h4>
                            <p className="text-sm text-gray-500">Receive updates and reminders</p>
                          </div>
                        </div>
                        <motion.button
                          onClick={() => setNotifications(!notifications)}
                          className={`relative w-12 h-6 rounded-full transition-colors ${
                            notifications ? 'bg-[#4D69B1]' : 'bg-gray-300'
                          }`}
                          whileTap={{ scale: 0.95 }}
                        >
                          <motion.div
                            className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md"
                            animate={{ x: notifications ? 26 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          />
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Privacy & Security */}
              {activeSection === 'privacy' && (
                <motion.div
                  key="privacy"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6"
                >
                  <h3 className="text-xl font-semibold text-[#272727] mb-6 flex items-center space-x-2">
                    <Shield className="w-6 h-6 text-[#4D69B1]" />
                    <span>Privacy & Security</span>
                  </h3>

                  <div className="space-y-6">
                    {/* Download Data */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                            <Download className="w-5 h-5 text-green-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Download My Data</h4>
                            <p className="text-sm text-gray-500">Export all your data and information</p>
                          </div>
                        </div>
                        <motion.button
                          className="flex items-center space-x-2 px-4 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="text-sm">Download</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Privacy Settings */}
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Eye className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-[#272727]">Privacy Settings</h4>
                            <p className="text-sm text-gray-500">Manage your privacy preferences</p>
                          </div>
                        </div>
                        <motion.button
                          className="flex items-center space-x-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="text-sm">Manage</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Delete Account */}
                    <div className="p-4 border border-red-200 rounded-lg bg-red-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                            <Trash2 className="w-5 h-5 text-red-600" />
                          </div>
                          <div>
                            <h4 className="font-medium text-red-800">Delete Account</h4>
                            <p className="text-sm text-red-600">Permanently delete your account and all data</p>
                          </div>
                        </div>
                        <motion.button
                          onClick={() => setShowDeleteConfirm(true)}
                          className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="text-sm">Delete</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white rounded-2xl p-6 max-w-md w-full"
              >
                <div className="text-center">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Trash2 className="w-8 h-8 text-red-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#272727] mb-2">Delete Account</h3>
                  <p className="text-gray-600 mb-6">
                    Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently removed.
                  </p>
                  <div className="flex space-x-3">
                    <motion.button
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      Cancel
                    </motion.button>
                    <motion.button
                      onClick={handleDeleteAccount}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      Delete Account
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default SettingsPage
