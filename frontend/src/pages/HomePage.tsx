import React from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/layout/Header'
import Hero from '../components/sections/Hero'
import About from '../components/sections/About'
import Projects from '../components/sections/Projects'
import Skills from '../components/sections/Skills'
import Contact from '../components/sections/Contact'
import Footer from '../components/layout/Footer'

const HomePage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>
        <Hero />
        <About />
        <Projects />
        <Skills />
        <Contact />
      </main>
      <Footer />
      
      {/* Navigation to Login Page */}
      <div className="fixed bottom-6 right-6 z-50">
        <Link
          to="/login"
          className="bg-[#4D69B1] hover:bg-[#3d5a9a] text-white px-6 py-3 rounded-lg font-medium transition-colors duration-200 shadow-lg hover:shadow-xl"
        >
          View Login Page
        </Link>
      </div>
    </div>
  )
}

export default HomePage



<<<<<<< HEAD






=======
>>>>>>> cbd5ae1 (frontend updated)
