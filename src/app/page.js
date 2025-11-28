"use client";
import { motion } from "framer-motion";
import { useEffect, useState, useRef } from "react";
import "@fortawesome/fontawesome-free/css/all.min.css";
import TextAnimate from "@/components/ui/text-animate";
import { Lock, Ticket, ShieldCheck, CheckCircle, FileText, FileEdit, FolderOpen, RefreshCw, Flag, Zap, Bot, BarChart3, Shield, ArrowRight } from "lucide-react";
import { LayoutTextFlip } from "@/components/ui/layout-text-flip";
function Splash({ onFinish }) {
  useEffect(() => {
    const t = setTimeout(() => onFinish(), 1600);
    return () => clearTimeout(t);
  }, [onFinish]);

  return (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-8 animate-fadeIn">
        <img
          src="/page-loader.gif"
          alt="loading"
          className="w-48 h-48 object-contain"
        />

        <div className="flex items-center gap-3 text-2xl font-extrabold">
          {/* Gradient PowerGrid */}
          <span className="bg-gradient-to-r from-[#0A2D7A] to-[#1E50D3] text-transparent bg-clip-text">
            PowerGrid
          </span>

          <span className="text-gray-400 font-medium">•</span>

          {/* Gradient TickIT */}
          <span className="bg-gradient-to-r from-[#0A2D7A] to-[#1E50D3] text-transparent bg-clip-text">
            TickIT
          </span>
        </div>
      </div>
    </div>
  );
}

function HeroSection() {
  const slides = [
    {
      title: "Unified Government IT Ticketing",
      subtitle:
        "Streamline ticket raising, service requests, and workflow management across powergrid with TickIT.",
    },
    {
      title: "AI-Driven Automation & Resolution",
      subtitle:
        "Automatically classify, prioritize, and route tickets using advanced AI and ML — ensuring faster response and minimal manual intervention.",
    },
    {
      title: "Secure, Compliant & Scalable",
      subtitle:
        "Government-grade security, end-to-end encryption, role-based access control, and audit trails for complete IT compliance.",
    },
  ];

  const [index, setIndex] = useState(0);
  const videoRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 4500);
    return () => clearInterval(t);
  }, [slides.length]);

  useEffect(() => {
    // Ensure video plays when component mounts
    if (videoRef.current) {
      videoRef.current.play().catch((error) => {
        // Autoplay was prevented, which is fine - user interaction will start it
        console.log("Video autoplay prevented:", error);
      });
    }
  }, []);

  const handleVideoPlay = () => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => { });
    }
  };

  return (
    <div
      className="relative h-80 md:h-[480px] lg:h-[600px] w-full overflow-hidden cursor-pointer"
      onClick={handleVideoPlay}
    >
      {/* Video Background */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="absolute inset-0 w-full h-full object-cover"
        onLoadedData={handleVideoPlay}
        onCanPlay={handleVideoPlay}
      >
        <source src="/hero-video.mp4" type="video/mp4" />
        Your browser does not support the video tag.
      </video>

      {/* Dark overlay for better text readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/60" />

      
      <div className="relative h-full flex items-center justify-center">
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto px-6 text-center text-white z-10"
        >
          <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold mb-4 drop-shadow-lg">
            {slides[index].title}
          </h2>
          <p className="mb-6 text-lg md:text-xl lg:text-2xl max-w-2xl mx-auto drop-shadow">
            {slides[index].subtitle}
          </p>
        </motion.div>
      </div>
      

      {/* Slide indicators */}
      <div className="absolute left-6 bottom-6 flex items-center gap-3 z-10">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={(e) => {
              e.stopPropagation();
              setIndex(i);
            }}
            suppressHydrationWarning
            className={`w-3 h-3 rounded-full transition-all duration-300 ${index === i ? "bg-white w-8" : "bg-white/40"
              }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState("features");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // hide splash after mount if not already hidden by Splash timeout
    const t = setTimeout(() => setLoading(false), 1800);
    return () => clearTimeout(t);
  }, []);

  const stats = [
    { value: 95, unit: "%", label: "Employee Satisfaction", delay: 0.8 },
    {
      value: 1.5,
      unit: "h",
      label: "Average Response Time",
      delay: 0.9,
      decimalPlaces: 1,
    },
    { value: 60, unit: "%", label: "AI Auto-Resolved", delay: 1.0 },
    { value: 3, unit: "x", label: "Faster Resolution", delay: 1.1 },
  ];

  const features = [
    {
      title: "AI-Powered Resolution",
      description:
        "Smart automation handles common issues instantly with machine learning",
    },
    {
      title: "Real-Time Analytics",
      description: "Comprehensive dashboard with live metrics and insights",
    },
    {
      title: "Enterprise Security",
      description: "Bank-level security with end-to-end encryption",
    },
    {
      title: "Lightning Fast",
      description: "Sub-second response times for all operations",
    },
  ];
  const testimonials = [
    {
      name: "Ananya Mehta",
      role: "Operations Head",
      company: "BharatGrid Solutions",
      content:
        "The platform transformed our workflow efficiency. The AI-driven diagnostics drastically reduced downtime.",
    },
    {
      name: "Rohit Shetty",
      role: "Senior Engineer",
      company: "EnergyFlow Corp",
      content:
        "A highly reliable system with real-time performance insights. The best tool for power infrastructure management.",
    },
    {
      name: "Priya Nair",
      role: "Project Supervisor",
      company: "UltraVolt Systems",
      content:
        "The automation and prediction system helped us cut operational costs by nearly 30%.",
    },
  ];

  const [selectedState, setSelectedState] = useState(null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {loading && <Splash onFinish={() => setLoading(false)} />}

      {/* ---------------- HEADER ---------------- */}
      <header className="border-b border-gray-300 shadow-sm sticky top-0 z-40 w-full">
        {/* Top utility bar */}
        <div className="bg-[#f1f1f1] text-[13px] text-gray-700 px-6 py-1 flex justify-between items-center w-full">
          <div className="flex gap-4">
            <button className="hover:text-black" suppressHydrationWarning>
              A+
            </button>
            <button className="hover:text-black" suppressHydrationWarning>
              A
            </button>
            <button className="hover:text-black" suppressHydrationWarning>
              A-
            </button>
            <button className="hover:text-black" suppressHydrationWarning>
              High Contrast
            </button>
          </div>
          <div className="flex gap-4">
            <button className="hover:text-black" suppressHydrationWarning>
              English
            </button>
            <button className="hover:text-black" suppressHydrationWarning>
              हिंदी
            </button>
          </div>
        </div>

        {/* Government Blue Bar */}
        <div className="bg-primary text-primary-foreground text-sm py-1 px-6 flex justify-between items-center">
          <span className="flex items-center gap-2">
            <img
              src="/emblem.png"
              alt="Government of India Emblem"
              className="h-6"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            Government of India | भारत सरकार
          </span>
          <span>Power Grid Corporation of India Limited</span>
        </div>

        {/* Main Header */}
        <div
          className="
      w-full
      flex
      justify-between
      items-center
      py-3
      px-10
      border-b border-border
      bg-card
  "
        >
          <div className="flex items-center gap-4">
            <img
              src="/Powergrid-logo.png"
              alt="PowerGrid"
              className="h-16"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div>
              <h1
                className="
          text-3xl font-extrabold
          text-primary
        "
              >
                TickIT
              </h1>
              <p className="text-xs text-gray-600 -mt-1">
                A Government of India Enterprise
              </p>
            </div>
          </div>

          <nav className="hidden md:flex gap-6 text-[17px] font-medium">
            {/* Navbar Items */}
            {[
              { name: "Company", link: "#about" },
              { name: "Services", link: "#tickit-capabilities" },
              { name: "FAQ", link: "#faq" },
              { name: "Testimonials", link: "#testimonials" },
            ].map((item, i) => (
              <button
                key={i}
                className="
        px-5 py-2
        rounded-lg
        transition-all duration-200 ease-out
        hover:bg-[#E4EFEF]
        hover:text-[#0A3FB1]
        hover:-translate-y-[2px]
        hover:shadow-sm
      "
                onClick={() => (window.location.href = item.link)}
                suppressHydrationWarning
              >
                {item.name}
              </button>
            ))}

            {/* Login */}
            <button
              onClick={() => (window.location.href = "/login")}
              className="
      px-6 py-2 
      rounded-lg
      transition-all duration-200 ease-out
      hover:bg-[#E4EFEF]
      hover:text-[#0A3FB1]
      hover:-translate-y-[2px]
      hover:shadow-sm
    "
              suppressHydrationWarning
            >
              Login
            </button>
          </nav>
        </div>
      </header>

      {/* ---------------- HERO / VIDEO SECTION ---------------- */}
      <section className="relative overflow-hidden w-full" id="home">
        <div className="w-full px-0 py-0">
          <div className="relative w-full rounded-none overflow-hidden shadow-lg">
            <HeroSection />
          </div>
        </div>
      </section>
      {/* <div className="relative z-100 h-full mt-6 flex items-center justify-center text-black font-medium text-9xl">
        <span className="text-green-500">Ask it.</span>&nbsp;
        <span className="text-blue-700">Fix it. </span>&nbsp;TickIT.
      </div> */}
      
      
      {/* ---------------- ABOUT TICKIT ---------------- */}
      <section
        id="about"
        className="relative py-20 bg-muted/30 overflow-hidden"
      >
        {/* Background Shapes */}
        <div className="absolute top-0 left-0 w-72 h-72 bg-blue-200 rounded-full blur-3xl opacity-40 -z-10"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-200 rounded-full blur-3xl opacity-40 -z-10"></div>

        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-14 items-center">
          {/* LEFT CONTENT */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
          >
            <p className="text-4xl leading-tight mb-6">
              About <span className="text-black font-extrabold font-stretch-90% text-4xl">TickIT</span>
            </p>

            <p className="text-gray-700 text-lg leading-relaxed">
              TickIT is a unified IT ticketing ecosystem built to simplify how
              employees raise, track, and resolve technical queries. Instead of
              navigating multiple portals, TickIT brings every interaction into
              a <span className="font-extrabold">single intelligent workspace</span>.
            </p>

            <p className="text-gray-700 text-lg leading-relaxed mt-4">
              Powered by modern automation and analytics, TickIT centralizes
              communication, enhances visibility across departments, and
              empowers users with real-time updates and guided self-service
              options — making ticket handling faster, clearer, and
              frustration-free.
            </p>

            <div className="flex flex-wrap gap-4 mt-8">
              <div className="px-5 py-3 text-black bg-white backdrop-blur-xl shadow-lg rounded-xl border border-gray-200">
                🚀 Faster Ticket Lifecycle
              </div>
              <div className="px-5 py-3 text-black bg-white backdrop-blur-xl shadow-lg rounded-xl border border-gray-200">
                🤖 Smart AI Assistance
              </div>
              <div className="px-5 py-3 text-black bg-white backdrop-blur-xl shadow-lg rounded-xl border border-gray-200">
                📊 Centralized Operations
              </div>
            </div>
          </motion.div>

          {/* RIGHT PANEL / MODERN CARD */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="relative mr-4"
          >
            <div className="p-8 rounded-3xl bg-card border border-border shadow-sm">
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                Why TickIT?
              </h3>
              <ul className="space-y-3 text-gray-700 text-lg">
                <li className="flex items-start gap-3">
                  <span className="text-blue-600 text-xl">✔</span>
                  One platform for all IT requests and service needs.
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-blue-600 text-xl">✔</span>
                  Eliminates portal confusion and reduces manual interventions.
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-blue-600 text-xl">✔</span>
                  Ensures transparency, accountability, and faster closures.
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-blue-600 text-xl">✔</span>
                  Empowers employees with automated responses and knowledge
                  access.
                </li>
              </ul>
            </div>

            {/* Floating Icon */}
            <div className="absolute -top-8 -right-8 bg-blue-600 text-white w-20 h-20 rounded-3xl shadow-xl flex items-center justify-center text-4xl">
              ⚡
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------- CORE FOUNDATIONS SECTION ---------------- */}
      <section className="bg-card py-20 select-none">
        <div className="max-w-7xl mx-auto px-6">
          <h2
            className="text-center text-4xl font-semibold bg-gradient-to-r from-[#0B3B8C] via-blue-700 to-[#0B3B8C]
                   text-transparent bg-clip-text tracking-tight"
          >
            The Foundation Behind TickIT
          </h2>

          <p className="text-center text-gray-600 mt-3 text-lg">
            Built to unify IT operations, automate workflows, and empower every
            employee with effortless support.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mt-20">
            {/* CARD 1 */}
            <div
              className="group relative bg-card rounded-3xl shadow-sm border border-border
                      hover:border-primary hover:shadow-md transition-all duration-500 p-10 pt-20"
            >
              {/* IMAGE HOLDER */}
              <div
                className="absolute -top-12 left-1/2 -translate-x-1/2 w-24 h-24 bg-white
                        rounded-3xl shadow-lg border border-blue-200 flex items-center justify-center"
              >
                <span className="text-5xl text-[#0B3B8C]">🎯</span>
              </div>

              <h3
                className="text-2xl font-semibold text-[#0B3B8C] text-center transition-all duration-500
                       group-hover:-translate-y-2"
              >
                Our Vision
              </h3>

              <p
                className="opacity-0 group-hover:opacity-100 group-hover:translate-y-3 text-center mt-3 
                      text-gray-600 text-sm transition-all duration-500"
              >
                To transform IT ticketing into a unified, intelligent, and
                self-evolving system that eliminates delays, confusion, and
                multi-platform dependency.
              </p>
            </div>

            {/* CARD 2 */}
            <div
              className="group relative bg-card rounded-3xl shadow-sm border border-border
                      hover:border-primary hover:shadow-md transition-all duration-500 p-10 pt-20"
            >
              <div
                className="absolute -top-12 left-1/2 -translate-x-1/2 w-24 h-24 bg-white
                        rounded-3xl shadow-lg border border-blue-200 flex items-center justify-center"
              >
                <span className="text-5xl text-[#0B3B8C]">🚀</span>
              </div>

              <h3
                className="text-2xl font-semibold text-[#0B3B8C] text-center transition-all duration-500
                       group-hover:-translate-y-2"
              >
                Our Mission
              </h3>

              <p
                className="opacity-0 group-hover:opacity-100 group-hover:translate-y-3 text-center mt-3 
                      text-gray-600 text-sm transition-all duration-500"
              >
                To automate ticket resolution using AI, provide seamless
                omnichannel access, and enable smart routing that ensures every
                problem reaches the right solution instantly.
              </p>
            </div>

            {/* CARD 3 */}
            <div
              className="group relative bg-card rounded-3xl shadow-sm border border-border
                      hover:border-primary hover:shadow-md transition-all duration-500 p-10 pt-20"
            >
              <div
                className="absolute -top-12 left-1/2 -translate-x-1/2 w-24 h-24 bg-white
                        rounded-3xl shadow-lg border border-blue-200 flex items-center justify-center"
              >
                <span className="text-5xl text-[#0B3B8C]">💎</span>
              </div>

              <h3
                className="text-2xl font-semibold text-[#0B3B8C] text-center transition-all duration-500
                       group-hover:-translate-y-2"
              >
                Our Values
              </h3>

              <p
                className="opacity-0 group-hover:opacity-100 group-hover:translate-y-3 text-center mt-3 
                      text-gray-600 text-sm transition-all duration-500"
              >
                Reliability, transparency, speed, and a human-centric
                approach—ensuring that technology empowers people rather than
                complicates support.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- MODERN SERVICE DOMAINS (TICKIT) ---------------- */}
      <section
        id="services"
        className="py-20 bg-muted/30 select-none"
      >
        <div className="max-w-7xl mx-auto px-6">
          {/* TITLE */}
          <div className="text-center mb-12">
            <h2 className="text-4xl font-semibold text-blue-900 tracking-wide">
              TickIT – Built for Modern IT Ecosystems
            </h2>
            <p className="mt-2 text-gray-600 text-base max-w-3xl mx-auto">
              A unified, AI-driven platform engineered to streamline IT service
              operations with automation, intelligent routing, and intuitive
              user experience — ensuring faster resolution and confident
              decision-making.
            </p>
          </div>

          {/* ---------------- MODERN SERVICE DOMAINS (TICKIT) ---------------- */}
          <section
            id="services"
            className="py-24 bg-muted/30 select-none relative overflow-hidden"
          >
            {/* Floating decorative shapes */}
            <div className="absolute top-0 left-0 w-64 h-64 bg-blue-200 rounded-full blur-3xl opacity-30 -z-10"></div>
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-pink-200 rounded-full blur-3xl opacity-30 -z-10"></div>

            <div className="max-w-6xl mx-auto px-6 space-y-20">
              {/* FEATURE 1 */}
              <motion.div
                initial={{ opacity: 0, x: -50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                className="flex flex-col md:flex-row items-center gap-8"
              >
                <div className="md:w-1/2 flex justify-center md:justify-start">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-blue-600 to-blue-400 flex items-center justify-center text-white text-4xl shadow-xl">
                    🎫
                  </div>
                </div>
                <div className="md:w-1/2">
                  <h3 className="text-3xl font-extrabold text-blue-900 mb-3">
                    Unified Ticket Management
                  </h3>
                  <p className="text-gray-700 text-lg leading-relaxed">
                    Streamlines ticket creation, tracking, and resolution in a
                    single console — eliminating system switching and ensuring
                    complete lifecycle visibility.
                  </p>
                </div>
              </motion.div>

              {/* FEATURE 2 */}
              <motion.div
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                className="flex flex-col md:flex-row-reverse items-center gap-8"
              >
                <div className="md:w-1/2 flex justify-center md:justify-end">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-purple-600 to-purple-400 flex items-center justify-center text-white text-4xl shadow-xl">
                    🤖
                  </div>
                </div>
                <div className="md:w-1/2">
                  <h3 className="text-3xl font-extrabold text-purple-800 mb-3">
                    Cognitive Ticket Intelligence
                  </h3>
                  <p className="text-gray-700 text-lg leading-relaxed">
                    Auto-classifies and prioritizes tickets using NLP and ML —
                    reducing manual effort and ensuring every request reaches
                    the right desk at the right time.
                  </p>
                </div>
              </motion.div>

              {/* FEATURE 3 */}
              <motion.div
                initial={{ opacity: 0, x: -50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                className="flex flex-col md:flex-row items-center gap-8"
              >
                <div className="md:w-1/2 flex justify-center md:justify-start">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-emerald-600 to-emerald-400 flex items-center justify-center text-white text-4xl shadow-xl">
                    🔄
                  </div>
                </div>
                <div className="md:w-1/2">
                  <h3 className="text-3xl font-extrabold text-emerald-700 mb-3">
                    Autonomous Routing Engine
                  </h3>
                  <p className="text-gray-700 text-lg leading-relaxed">
                    Distributes tickets intelligently based on skillset,
                    workload, and history — minimizing SLA breaches and
                    accelerating issue resolution.
                  </p>
                </div>
              </motion.div>

              {/* FEATURE 4 */}
              <motion.div
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                className="flex flex-col md:flex-row-reverse items-center gap-8"
              >
                <div className="md:w-1/2 flex justify-center md:justify-end">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-pink-600 to-pink-400 flex items-center justify-center text-white text-4xl shadow-xl">
                    💬
                  </div>
                </div>
                <div className="md:w-1/2">
                  <h3 className="text-3xl font-extrabold text-pink-700 mb-3">
                    Conversational Helpdesk Assistant
                  </h3>
                  <p className="text-gray-700 text-lg leading-relaxed">
                    Enables employees to resolve common tasks instantly — from
                    password resets to software access — reducing dependency on
                    IT teams.
                  </p>
                </div>
              </motion.div>
            </div>
          </section>
        </div>
      </section>

      {/* ---------------- WHY CHOOSE TICKIT ---------------- */}
      <section id="why-tickit" className="py-24 bg-card select-none">
        <div className="max-w-7xl mx-auto px-6">
          {/* TITLE */}
          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-4xl font-extrabold bg-gradient-to-r from-blue-900 via-blue-700 to-blue-900
                 text-transparent bg-clip-text tracking-tight text-center mb-12"
          >
            Why Choose TickIT?
          </motion.h2>

          <p className="max-w-3xl mx-auto text-center text-gray-600 text-lg mb-20">
            TickIT is purpose-built to unify IT support operations, eliminate
            platform fragmentation, and bring AI-powered intelligence into
            everyday service workflows — without changing how you work.
          </p>

          {/* ---------------- WHY CHOOSE TICKIT CARDS ---------------- */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
            {/* CARD 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                01
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                Unified Ticketing Hub
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                No more switching between multiple portals. Emails, chat
                queries, and legacy systems are seamlessly merged into one
                intelligent platform.
              </p>
            </motion.div>

            {/* CARD 2 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                02
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                AI-Powered Resolution
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                Leverages NLP and Machine Learning to classify, route, and
                resolve tickets automatically — drastically reducing
                intervention time and human error.
              </p>
            </motion.div>

            {/* CARD 3 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                03
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                Zero Learning Curve
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                Users interact using natural language through chatbot, email, or
                existing portals — TickIT fits into existing workflows without
                retraining.
              </p>
            </motion.div>

            {/* CARD 4 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                04
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                Faster Closure, Happier Users
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                Automated routing and self-service reduce waiting time, SLA
                breaches, repeated follow-ups, and ticket pile-ups.
              </p>
            </motion.div>

            {/* CARD 5 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                05
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                Enterprise-Grade Security
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                Built with compliance-first architecture, ensuring data
                integrity, audit logging, and secure multi-level access control.
              </p>
            </motion.div>

            {/* CARD 6 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center bg-card
               border border-border rounded-3xl shadow-sm p-10 hover:-translate-y-3
               hover:shadow-md transition-all duration-500"
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-blue-900 text-white text-2xl font-bold">
                06
              </div>
              <h3 className="mt-4 text-xl font-semibold text-blue-900 text-center">
                Insight-Driven Decisions
              </h3>
              <p className="text-gray-700 text-base mt-2 text-center leading-relaxed">
                Dashboards reveal patterns, recurring issues, and service gaps —
                enabling leadership to act proactively, not reactively.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------------- WORKFLOW / PROCESS FLOW ---------------- */}
      <section
        id="workflow"
        className="py-24 bg-muted/30 relative overflow-hidden select-none"
      >
        <div className="absolute top-0 left-0 w-64 h-64 bg-blue-200 rounded-full blur-3xl opacity-20 -z-10"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-200 rounded-full blur-3xl opacity-20 -z-10"></div>

        <div className="max-w-6xl mx-auto px-6 text-center">
          <h2 className="text-4xl md:text-5xl font-extrabold text-foreground mb-12">
            How a Ticket Flows in TickIT
          </h2>

          <div className="relative flex flex-col md:flex-row items-center justify-between gap-4 mt-20 w-full">
            {/* ---------------- ANIMATED FLOW LINE (Desktop) ---------------- */}
            {/* Background Track */}
            <div className="hidden md:block absolute top-10 left-0 w-full h-1 bg-border -z-20" />

            {/* Moving Progress Line */}
            <motion.div
              initial={{ width: "0%" }}
              whileInView={{ width: "100%" }}
              transition={{ duration: 5, ease: "linear", repeat: Infinity }}
              className="hidden md:block absolute top-10 left-0 h-1 bg-gradient-to-r from-blue-600 to-blue-400 -z-10"
            />

            {/* Traveling Ticket Icon */}
            <motion.div
              initial={{ left: "0%" }}
              whileInView={{ left: "100%" }}
              transition={{ duration: 5, ease: "linear", repeat: Infinity }}
              className="hidden md:flex absolute top-6 -ml-4 z-0 items-center justify-center w-8 h-8 bg-primary text-primary-foreground rounded-full shadow-lg border-2 border-white"
            >
              <Ticket className="w-4 h-4" />
            </motion.div>

            {/* ---------------- STEPS & ARROWS ---------------- */}
            {["Raised", "Categorized", "Routed", "Resolved", "Closed"].flatMap(
              (step, idx, arr) => {
                const icons = [FileEdit, FolderOpen, RefreshCw, CheckCircle, Flag];
                const Icon = icons[idx];
                const isLast = idx === arr.length - 1;
                const stepIndex = idx * 2; // 0, 2, 4, 6, 8

                // Duration = 5s. Total segments = 8.
                const DURATION = 5;
                const position = stepIndex / 8;

                const stepElement = (
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: idx * 0.1 }}
                    className="flex flex-col items-center group relative z-10"
                  >
                    {/* Step Icon Container */}
                    <motion.div
                      animate={{
                        scale: [1, 1.2, 1],
                        borderColor: ["hsl(var(--border))", "hsl(var(--primary))", "hsl(var(--border))"],
                        boxShadow: ["0 0 0px rgba(0,0,0,0)", "0 0 20px rgba(59, 130, 246, 0.5)", "0 0 0px rgba(0,0,0,0)"]
                      }}
                      transition={{
                        duration: 1,
                        repeat: Infinity,
                        delay: position * DURATION,
                        repeatDelay: DURATION - 1
                      }}
                      className="w-20 h-20 flex items-center justify-center rounded-full bg-card border-4 border-border shadow-lg mb-6 transition-colors"
                    >
                      <Icon className="w-8 h-8 text-foreground group-hover:text-primary transition-colors" />
                    </motion.div>

                    {/* Step Label */}
                    <span className="text-lg font-semibold text-foreground bg-background/80 px-3 py-1 rounded-full backdrop-blur-sm border border-border/50 shadow-sm">
                      {step}
                    </span>
                  </motion.div>
                );

                if (isLast) return [stepElement];

                // Arrow Element
                const arrowIndex = stepIndex + 1;
                const arrowPosition = arrowIndex / 8;

                const arrowElement = (
                  <motion.div
                    key={`arrow-${idx}`}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    transition={{ delay: 0.5 + idx * 0.1 }}
                    className="flex items-center justify-center"
                  >
                    <motion.div
                      animate={{
                        color: ["hsl(var(--muted-foreground))", "hsl(var(--primary))", "hsl(var(--muted-foreground))"],
                        scale: [1, 1.5, 1]
                      }}
                      transition={{
                        duration: 0.5,
                        repeat: Infinity,
                        delay: arrowPosition * DURATION,
                        repeatDelay: DURATION - 0.5
                      }}
                    >
                      <ArrowRight className="w-6 h-6 md:rotate-0 rotate-90" />
                    </motion.div>
                  </motion.div>
                );

                return [stepElement, arrowElement];
              }
            )}
          </div>
        </div>
      </section>

      {/* ---------------- TICKIT CAPABILITIES ---------------- */}
      <section id="tickit-capabilities" className="py-24 bg-card select-none">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          {/* LEFT TEXT CONTENT */}
          <div>
            <h2
              className="text-4xl font-extrabold tracking-tight 
                     bg-gradient-to-r from-blue-900 via-blue-700 to-blue-900
                     text-transparent bg-clip-text"
            >
              Helpdesk Ticketing Reinvented.
            </h2>

            <p className="mt-6 text-gray-700 text-lg leading-relaxed">
              TickIT isn&apos;t just another support tool — it&apos;s an
              intelligent workflow engine that understands your organization. By
              simplifying ticket creation, auto-assigning tasks to the right
              teams, and offering instant visibility, TickIT turns operational
              chaos into a structured, predictable, and efficient process.
            </p>

            <p className="mt-4 text-gray-700 text-lg leading-relaxed">
              From IT service requests to infrastructure issues and field
              escalations, TickIT accelerates resolution times, boosts
              accountability, and ensures no ticket is ever lost, ignored, or
              misrouted — finally delivering support the way it should be.
            </p>

            <button
              className="mt-8 px-8 py-4 bg-blue-700 text-white rounded-xl text-lg font-medium
                         hover:bg-blue-800 transition-all duration-300 shadow-md hover:shadow-xl"
              suppressHydrationWarning
            >
              Book a Demo
            </button>
          </div>

          {/* RIGHT VISUAL / IMAGE SLOT */}
          <div className="flex justify-center">
            <img
              src="/tickit-dashboard.png"
              alt="TickIT Dashboard"
              className="rounded-3xl shadow-xl border border-blue-100 w-[90%] hover:-translate-y-2 transition-all duration-500"
            />
          </div>
        </div>
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section className="py-20 bg-muted/30" id="features">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent mb-4">
              Powerful Features
            </h2>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">
              Everything you need to streamline your support operations and
              deliver exceptional service.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -5 }}
                className="bg-card rounded-2xl border border-border p-6 shadow-sm hover:shadow-md transition-all duration-300 group"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform duration-300">
                  {/* icon placeholder */}
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-3">
                  <TextAnimate
                    as="span"
                    by="word"
                    animation="slideUp"
                    delay={0.1 + index * 0.1}
                    className="block"
                  >
                    {feature.title}
                  </TextAnimate>
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  <TextAnimate
                    as="span"
                    by="word"
                    animation="fadeIn"
                    delay={0.2 + index * 0.1}
                    className="block"
                  >
                    {feature.description}
                  </TextAnimate>
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      {/* ---------------- CITIZEN / EMPLOYEE IMPACT ---------------- */}
      <section
        id="impact"
        className="py-24 bg-card select-none relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-pink-200 rounded-full blur-3xl opacity-20 -z-10"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-200 rounded-full blur-3xl opacity-20 -z-10"></div>

        <div className="max-w-6xl mx-auto px-6 text-center space-y-16">
          <h2 className="text-4xl md:text-5xl font-extrabold text-blue-900">
            Transforming Government Service
          </h2>
          <p className="text-gray-700 text-lg max-w-3xl mx-auto">
            TickIT helps employees and citizens experience faster, more
            transparent, and empowered service — backed by data-driven insights.
          </p>

          <div className="flex flex-col md:flex-row justify-center items-center gap-12 md:gap-24">
            {/* Stat 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex flex-col items-center"
            >
              <div className="text-5xl font-extrabold text-blue-600 mb-2">
                3x
              </div>
              <div className="text-lg text-gray-700">
                Faster Ticket Resolution
              </div>
            </motion.div>

            {/* Stat 2 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="flex flex-col items-center"
            >
              <div className="text-5xl font-extrabold text-purple-600 mb-2">
                0
              </div>
              <div className="text-lg text-gray-700">Misrouted Requests</div>
            </motion.div>

            {/* Stat 3 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="flex flex-col items-center"
            >
              <div className="text-5xl font-extrabold text-pink-600 mb-2">
                70%
              </div>
              <div className="text-lg text-gray-700">
                Issues Solved by Employees Themselves
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------------- CONTACT SECTION ---------------- */}
      <section id="contact" className="py-20 bg-card select-none">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          {/* LEFT SIDE CONTENT */}
          <div className="space-y-5">
            <h2
              className="text-4xl font-bold leading-tight
                     bg-gradient-to-r from-blue-900 via-blue-700 to-blue-900 
                     text-transparent bg-clip-text"
            >
              Better Ticketing. Faster Support.
            </h2>

            <p className="text-gray-600 text-lg">
              TickIT brings every IT interaction into one intelligent
              platform—no more switching portals, no more waiting for responses.
              Our AI-powered ticket engine transforms resolution into a fast,
              automated and predictable experience.
            </p>

            <ul className="space-y-3 text-gray-700">
              <li className="flex items-start gap-3">
                <span className="text-blue-700 text-xl">✔</span>
                Unified ticket creation from multiple sources
              </li>

              <li className="flex items-start gap-3">
                <span className="text-blue-700 text-xl">✔</span>
                AI-classified issues with smart routing
              </li>

              <li className="flex items-start gap-3">
                <span className="text-blue-700 text-xl">✔</span>
                Automated updates, alerts & reminders
              </li>
            </ul>

            <p className="text-gray-500 text-sm pt-2">
              Choose better workflows. Choose clarity. Choose{" "}
              <span className="font-semibold">TickIT</span>.
            </p>
          </div>

          {/* RIGHT SIDE CONTACT BOX */}
          <div
            className="bg-card border border-border shadow-sm rounded-2xl p-8 space-y-6
                    hover:shadow-md transition-all duration-500"
          >
            <h3 className="text-2xl font-semibold text-blue-900 text-center">
              Contact Us
            </h3>

            <input
              type="email"
              placeholder="Your email address"
              className="w-full px-4 py-3 bg-background border border-input rounded-xl text-foreground 
                   focus:outline-none focus:ring-2 focus:ring-ring"
              suppressHydrationWarning
            />

            <textarea
              rows="3"
              placeholder="Write your message..."
              className="w-full px-4 py-3 bg-background border border-input rounded-xl text-foreground 
                   focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              suppressHydrationWarning
            />

            <button
              className="w-full py-3 bg-blue-700 text-white rounded-xl font-medium
                   hover:bg-blue-900 transition-all duration-300 shadow-md hover:shadow-xl"
              suppressHydrationWarning
            >
              Send Message
            </button>

            <p className="text-center text-gray-500 text-xs">
              Our team will respond within 24 hours.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- SECURITY & COMPLIANCE ---------------- */}
      <section
        id="security"
        className="py-20 bg-muted/30 select-none"
      >
        <div className="max-w-7xl mx-auto px-6">
          {/* TITLE */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent mb-4">
              Security & Compliance
            </h2>
            <p className="text-gray-600 text-lg max-w-3xl mx-auto">
              TickIT is built with government-grade security standards, ensuring
              data integrity, privacy, and authorized access at all levels.
            </p>
          </motion.div>

          {/* FEATURES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* FEATURE 1 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="flex gap-6 p-6 bg-card/70 backdrop-blur-xl border border-border rounded-2xl shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-center justify-center w-16 h-16 bg-blue-600 text-white rounded-full shadow-md">
                <Lock className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900">
                  End-to-End Encryption
                </h3>
                <p className="text-gray-700 mt-1 text-sm leading-relaxed">
                  All communications and tickets are encrypted from submission
                  to resolution, ensuring sensitive information is protected at
                  every step.
                </p>
              </div>
            </motion.div>

            {/* FEATURE 2 */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="flex gap-6 p-6 bg-card/70 backdrop-blur-xl border border-border rounded-2xl shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-center justify-center w-16 h-16 bg-purple-600 text-white rounded-full shadow-md">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900">
                  Role-Based Access Control
                </h3>
                <p className="text-gray-700 mt-1 text-sm leading-relaxed">
                  Only authorized personnel can access sensitive data and
                  perform specific actions, reducing risk and ensuring
                  accountability.
                </p>
              </div>
            </motion.div>

            {/* FEATURE 3 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="flex gap-6 p-6 bg-card/70 backdrop-blur-xl border border-border rounded-2xl shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-center justify-center w-16 h-16 bg-emerald-600 text-white rounded-full shadow-md">
                <CheckCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900">
                  Compliance & Audit Logging
                </h3>
                <p className="text-gray-700 mt-1 text-sm leading-relaxed">
                  Every action and ticket update is logged, creating a full
                  audit trail for compliance with government regulations.
                </p>
              </div>
            </motion.div>

            {/* FEATURE 4 */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="flex gap-6 p-6 bg-card/70 backdrop-blur-xl border border-border rounded-2xl shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-center justify-center w-16 h-16 bg-pink-600 text-white rounded-full shadow-md">
                <FileText className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900">
                  Policy-Driven Security
                </h3>
                <p className="text-gray-700 mt-1 text-sm leading-relaxed">
                  Security policies can be enforced automatically across the
                  platform, aligning IT operations with government standards.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------------- TESTIMONIALS ---------------- */}
      <section className="py-20" id="testimonials">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl font-bold bg-gradient-to-br from-gray-900 to-gray-700 bg-clip-text text-transparent mb-4">
              Trusted by Industry Leaders
            </h2>
            <p className="text-gray-600 text-lg">
              See what our customers have to say about their experience.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.2 }}
                className="bg-card/80 backdrop-blur-xl rounded-2xl border border-border p-6 shadow-sm hover:shadow-md transition-all duration-300"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white font-semibold">
                    {testimonial.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900">
                      {testimonial.name}
                    </div>
                    <div className="text-sm text-gray-600">
                      {testimonial.role}
                    </div>
                    <div className="text-xs text-blue-600 font-medium">
                      {testimonial.company}
                    </div>
                  </div>
                </div>
                <p className="text-gray-700 leading-relaxed italic">
                  “{testimonial.content}”
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="py-20 bg-[#0B3B8C]">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl font-bold text-white mb-6">
              Ready to Transform Your IT Support?
            </h2>

            <p className="text-blue-100 text-xl mb-8 max-w-2xl mx-auto">
              TickIT gives organizations a unified, AI-powered platform to
              automate, manage and resolve IT tickets faster than ever.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="cursor-pointer px-8 py-4 bg-white text-[#0B3B8C] rounded-2xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
                suppressHydrationWarning
              >
                Get Started Today
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="cursor-pointer px-8 py-4 bg-transparent border-2 border-white text-white rounded-2xl font-semibold hover:bg-white/10 transition-all duration-300"
                suppressHydrationWarning
              >
                Schedule a Demo
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>
      {/* ---------------- FAQ / QUICK GUIDE ---------------- */}
      <section
        id="faq"
        className="py-24 bg-muted/30 select-none relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-64 h-64 bg-blue-200 rounded-full blur-3xl opacity-20 -z-10"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-200 rounded-full blur-3xl opacity-20 -z-10"></div>

        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-start">
          {/* LEFT COLUMN: Accordion */}
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-blue-900 mb-8">
              FAQ / Quick Guide
            </h2>
            <p className="text-gray-700 text-base mb-8">
              Everything government staff and IT admins need to know about using
              TickIT effectively.
            </p>

            <div className="space-y-4">
              {[
                {
                  question: "How do I raise a ticket?",
                  answer:
                    "You can raise a ticket via the TickIT web portal, chatbot, or email. Select the type of request, provide details, and submit — TickIT will automatically route it to the correct department.",
                },
                {
                  question: "How is data secured?",
                  answer:
                    "TickIT uses end-to-end encryption, role-based access control, and audit trails to ensure complete data security and compliance with government IT standards.",
                },
                {
                  question: "Can I integrate with existing portals?",
                  answer:
                    "Yes, TickIT can seamlessly integrate with your existing email systems, legacy ticketing platforms, ERP solutions, and other government IT portals without disrupting workflows.",
                },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: idx * 0.2 }}
                  className="border border-gray-200 rounded-xl bg-white shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300"
                >
                  <details className="group cursor-pointer">
                    <summary className="flex justify-between items-center p-4 text-base font-semibold text-gray-800 list-none">
                      {item.question}
                      <span className="transition-transform duration-300 group-open:rotate-45 text-lg text-blue-600">
                        +
                      </span>
                    </summary>
                    <p className="p-4 pt-0 text-gray-600 text-sm leading-relaxed border-t border-gray-200">
                      {item.answer}
                    </p>
                  </details>
                </motion.div>
              ))}
            </div>
          </div>

          {/* RIGHT COLUMN: Key Stats / Visuals */}
          <div className="flex flex-col gap-6">
            {[
              {
                label: "Tickets Resolved Faster",
                value: "3x",
                color: "bg-blue-600",
              },
              {
                label: "Zero Misrouted Requests",
                value: "100%",
                color: "bg-green-600",
              },
              {
                label: "Employee Empowerment",
                value: "70%",
                color: "bg-purple-600",
              },
            ].map((stat, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.2 }}
                className={`p-6 rounded-2xl shadow-xl text-white ${stat.color} relative overflow-hidden hover:-translate-y-2 transition-transform duration-500`}
              >
                <div className="text-3xl font-bold">{stat.value}</div>
                <div className="text-sm mt-2">{stat.label}</div>
                {/* Floating Icon */}
                <div className="absolute -top-3 -right-3 w-12 h-12 bg-white/30 rounded-full flex items-center justify-center text-xl">
                  ⚡
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <footer className="w-full">
        {/* ================= TOP GOV LOGOS ================ */}
        <div className="bg-white border-b border-gray-200 py-6 px-6 md:px-16">
          <div className="flex flex-wrap justify-between items-center gap-6">
            <img
              src="/g20.jpg"
              alt="G20 Logo"
              className="h-14 object-contain"
            />
            <img
              src="/power.svg"
              alt="Power Grid"
              className="h-14 object-contain"
            />
            <img
              src="/emblem.png"
              alt="Government Emblem"
              className="h-14 object-contain"
            />
            <img
              src="/Powergrid-logo.png"
              alt="PowerGrid Logo"
              className="h-14 object-contain"
            />
          </div>
        </div>

        {/* ================= MAIN BLUE AREA ================= */}
        <div className="bg-gradient-to-r from-[#0A1E43] to-[#0E3272] text-white py-14 px-6 md:px-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            {/* LEFT BLOCK – LOGO + SOCIALS */}
            <div>
              <img
                src="/Powergrid-logo.png"
                alt="PowerGrid Corporation"
                className="h-16 mb-4"
              />

              {/* Soft underline */}
              <div className="w-20 h-[2px] bg-white/40 mb-4"></div>

              <p className="text-sm mb-3 opacity-80">Follow us on</p>

              <div className="flex gap-5 text-xl">
                <i className="fab fa-facebook"></i>
                <i className="fab fa-twitter"></i>
                <i className="fab fa-youtube"></i>
                <i className="fab fa-linkedin"></i>
              </div>
            </div>

            {/* REGISTERED OFFICE */}
            <div>
              <h4 className="text-lg font-bold mb-3">Registered Office</h4>

              <p className="text-sm leading-relaxed flex items-start gap-3">
                <i className="fas fa-map-marker-alt mt-1"></i>
                B-9, Qutab Institutional Area,
                <br />
                Katwaria Sarai, New Delhi – 110016
              </p>
            </div>

            {/* CORPORATE OFFICE */}
            <div>
              <h4 className="text-lg font-bold mb-3">Corporate Office</h4>

              <p className="text-sm leading-relaxed flex items-start gap-3">
                <i className="fas fa-map-marker-alt mt-1"></i>
                Saudamini, Plot No. 2, Sector 29,
                <br />
                Gurgaon (Haryana) – 122001
              </p>
            </div>

            {/* EXTRA SECTION – USEFUL INFO */}
            <div>
              <h4 className="text-lg font-bold mb-3">Quick Information</h4>
              <ul className="text-sm space-y-2 opacity-90">
                <li>24x7 AI Ticketing Support</li>
                <li>Enterprise Grade Security</li>
                <li>Nationwide Operational Presence</li>
                <li>ISO & Gov Standards Compliant</li>
              </ul>
            </div>
          </div>
        </div>

        {/* ================= LINK STRIP ================= */}
        <div className="bg-black text-gray-300 py-8 px-6 md:px-16 text-sm">
          <div className="flex flex-wrap gap-6">
            <a href="#" className="hover:text-white">
              Copyright Policy
            </a>
            <a href="#" className="hover:text-white">
              Hyperlinking Policy
            </a>
            <a href="#" className="hover:text-white">
              Terms of Use
            </a>
            <a href="#" className="hover:text-white">
              Help
            </a>
            <a href="#" className="hover:text-white">
              Gazette of India
            </a>
            <a href="#" className="hover:text-white">
              Public Grievance
            </a>
            <a href="#" className="hover:text-white">
              FAQs
            </a>
          </div>

          <div className="mt-6 text-xs text-gray-500">
            Last Updated : 25 November, 2025
            <br />
            Visitors Count : 11478
          </div>
        </div>

        {/* ================= COPYRIGHT ================= */}
        <div className="bg-[#061936] text-gray-400 py-4 text-center text-xs">
          © {new Date().getFullYear()} Power Grid Corporation of India Ltd.
          (POWERGRID), Ministry of Power. All Rights Reserved
        </div>
      </footer>
    </div>
  );
}
