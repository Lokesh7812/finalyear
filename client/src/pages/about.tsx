import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Code2,
  Briefcase,
  Award,
  Mail,
  Phone,
  Linkedin,
  Instagram,
  ExternalLink,
  MapPin,
  GraduationCap,
  Sparkles,
  Home,
  ArrowLeft
} from "lucide-react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";

export default function About() {
  const experience = [
    {
      title: "Full-Stack Developer Intern",
      company: "Keyan Technologies",
      period: "Jun 2025 – Jul 2025",
      description: "Built responsive Admin Dashboard UI using React, Vite, and MUI. Delivered production-ready components in a collaborative environment."
    },
    {
      title: "Client-Based Web Development",
      company: "Freelance",
      period: "2023 – Present",
      description: "Delivered 30+ websites including portfolios, landing pages, and business sites. Focused on responsive UI, SEO optimization, and performance."
    }
  ];

  const skills = {
    frontend: ["HTML5", "CSS3", "JavaScript", "React.js", "Tailwind CSS", "Bootstrap", "MUI"],
    backend: ["Node.js", "Express.js"],
    databases: ["MongoDB", "MySQL"],
    tools: ["Git", "GitHub", "Vite", "VS Code", "Figma", "Canva", "Firebase", "Vercel", "GoDaddy"]
  };

  const projects = [
    { name: "nationalhrfoundation.org", url: "https://nationalhrfoundation.org" },
    { name: "khansevents.com", url: "https://khansevents.com" },
    { name: "freezeenterprises.in", url: "https://freezeenterprises.in" },
    { name: "mindgrooveacademy.in", url: "https://mindgrooveacademy.in" },
    { name: "safeandstudyacademy.in", url: "https://safeandstudyacademy.in" },
    { name: "strawberryartistry.in", url: "https://strawberryartistry.in" }
  ];

  // Animation Variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { type: "spring", stiffness: 100 }
    }
  };

  const floatVariants = {
    animate: {
      y: [0, -15, 0],
      rotate: [0, 1, -1, 0],
      transition: {
        duration: 5,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  // 3D Card Hover Effect
  const cardHover = {
    rest: { scale: 1, rotateX: 0, rotateY: 0, z: 0 },
    hover: {
      scale: 1.02,
      rotateX: 2,
      rotateY: -2,
      z: 10,
      transition: { type: "spring", stiffness: 300, damping: 15 }
    },
    tap: { scale: 0.98 }
  };

  const { scrollYProgress } = useScroll();
  const headerOpacity = useTransform(scrollYProgress, [0, 0.1], [0.95, 0.8]);
  const headerBlur = useTransform(scrollYProgress, [0, 0.1], ["0px", "8px"]);

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      className="min-h-screen bg-background overflow-x-hidden perspective-1000"
    >
      {/* Navigation Header */}
      <motion.header
        style={{ opacity: headerOpacity, backdropFilter: `blur(${headerBlur})` }}
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
        className="sticky top-0 z-50 border-b bg-background/95 supports-[backdrop-filter]:bg-background/60"
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14 md:h-16">
            <Button variant="ghost" size="sm" asChild className="gap-2">
              <Link href="/">
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back to Builder</span>
                <span className="sm:hidden">Back</span>
              </Link>
            </Button>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2"
            >
              <img src="/logo.jpg" alt="Teclanc.AI Logo" className="w-8 h-8 rounded-lg object-cover" />
              <span className="text-lg font-semibold">Teclanc.AI</span>
            </motion.div>
            <Button variant="default" size="sm" asChild className="gap-2 transition-transform hover:scale-105 active:scale-95">
              <Link href="/">
                <Home className="w-4 h-4" />
                <span className="hidden sm:inline">Home</span>
              </Link>
            </Button>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b bg-gradient-to-b from-primary/5 to-background">
        <div className="container mx-auto px-4 py-12 md:py-20">
          <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
            {/* Profile Image - 3D Float */}
            <motion.div
              variants={floatVariants}
              animate="animate"
              className="flex-shrink-0 perspective-1000"
            >
              <div className="relative group">
                <motion.div
                  whileHover={{ rotateY: 10, rotateX: -10, scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className="w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden border-4 border-primary/20 shadow-2xl transform-style-3d bg-background"
                >
                  <img
                    src="/Lokesh.jpg"
                    alt="Lokesh S - Creator of Teclanc.AI"
                    className="w-full h-full object-cover"
                  />
                </motion.div>
                <motion.div
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.5, type: "spring" }}
                  className="absolute -bottom-2 -right-2 bg-primary text-primary-foreground rounded-full p-3 shadow-lg z-10"
                >
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </motion.div>
              </div>
            </motion.div>

            {/* Hero Content - Staggered Reveal */}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex-1 text-center lg:text-left"
            >
              <motion.div variants={itemVariants} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
                <Code2 className="w-4 h-4" />
                Creator of Teclanc.AI
              </motion.div>
              <motion.h1 variants={itemVariants} className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4">
                Lokesh S
              </motion.h1>
              <motion.p variants={itemVariants} className="text-xl md:text-2xl text-muted-foreground mb-6">
                Full-Stack Developer | MERN Stack Specialist
              </motion.p>
              <motion.div variants={itemVariants} className="flex items-center justify-center lg:justify-start gap-2 text-muted-foreground mb-6">
                <MapPin className="w-5 h-5" />
                <span>Chennai, India</span>
              </motion.div>
              <motion.p variants={itemVariants} className="text-base md:text-lg text-muted-foreground max-w-2xl mb-8">
                Final-year Computer Science Engineering student and aspiring MERN Stack Developer with strong
                experience in building responsive and scalable web applications. Delivered 30+ real-world client
                websites with a focus on modern design and performance.
              </motion.p>
              <motion.div variants={itemVariants} className="flex flex-wrap gap-3 justify-center lg:justify-start">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button asChild className="shadow-lg hover:shadow-primary/25 transition-all">
                    <a href="mailto:teclancwebsolutions@gmail.com">
                      <Mail className="w-4 h-4 mr-2" />
                      Contact Me
                    </a>
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button variant="outline" asChild className="shadow-sm hover:shadow-md transition-all">
                    <a href="https://teclanc.vercel.app" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Portfolio
                    </a>
                  </Button>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="container mx-auto px-4 py-12 md:py-16 perspective-1000"
      >
        <div className="max-w-4xl mx-auto">
          <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-6 text-center">About Teclanc.AI</motion.h2>
          <motion.div
            variants={itemVariants}
            initial="rest"
            whileHover="hover"
            whileTap="tap"
          >
            <Card className="p-6 md:p-8 bg-muted/30 transform-style-3d transition-colors hover:bg-muted/50">
              <motion.p
                variants={cardHover}
                className="text-base md:text-lg text-muted-foreground leading-relaxed transform-style-3d"
              >
                Teclanc.AI was built to simplify website creation and help users convert ideas into functional
                websites instantly. Leveraging the power of AI, this tool enables anyone—from beginners to
                professionals—to generate production-ready HTML, CSS, and JavaScript code with just a simple
                text prompt. The platform emphasizes clean code, responsive design, and rapid development.
              </motion.p>
            </Card>
          </motion.div>
        </div>
      </motion.section>

      {/* Experience Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="bg-muted/30 border-y perspective-1000"
      >
        <div className="container mx-auto px-4 py-12 md:py-16">
          <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-8 text-center">Experience</motion.h2>
          <div className="max-w-4xl mx-auto grid gap-6">
            {experience.map((exp, index) => (
              <motion.div
                key={index}
                variants={itemVariants}
                initial="rest"
                whileHover="hover"
                whileTap="tap"
              >
                <Card className="p-6 md:p-8 overflow-hidden transform-style-3d hover:shadow-xl transition-all border-l-4 border-l-transparent hover:border-l-primary cursor-default">
                  <motion.div variants={cardHover} className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center transform transition-transform group-hover:rotate-12">
                      <Briefcase className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold mb-1">{exp.title}</h3>
                      <p className="text-primary font-medium mb-2">{exp.company}</p>
                      <p className="text-sm text-muted-foreground mb-3">{exp.period}</p>
                      <p className="text-muted-foreground">{exp.description}</p>
                    </div>
                  </motion.div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Skills Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="container mx-auto px-4 py-12 md:py-16"
      >
        <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-8 text-center">Tech Stack</motion.h2>
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { title: "Frontend", skills: skills.frontend },
            { title: "Backend", skills: skills.backend },
            { title: "Databases", skills: skills.databases },
            { title: "Tools", skills: skills.tools.slice(0, 6) }
          ].map((category, idx) => (
            <motion.div
              key={idx}
              variants={itemVariants}
              initial="rest"
              whileHover="hover"
            >
              <Card className="p-6 h-full hover:shadow-lg transition-shadow bg-card/50 backdrop-blur-sm border-primary/10 hover:border-primary/30">
                <motion.div variants={cardHover} className="transform-style-3d">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-primary" />
                    {category.title}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {category.skills.map((skill, i) => (
                      <motion.span
                        key={i}
                        whileHover={{ scale: 1.1, y: -2 }}
                        className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm cursor-default inline-block shadow-sm"
                      >
                        {skill}
                      </motion.span>
                    ))}
                  </div>
                </motion.div>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Projects Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="bg-muted/30 border-y"
      >
        <div className="container mx-auto px-4 py-12 md:py-16">
          <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-8 text-center">Client Projects</motion.h2>
          <div className="max-w-5xl mx-auto grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project, index) => (
              <motion.div
                key={index}
                variants={itemVariants}
                whileHover={{ scale: 1.03, y: -5 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card className="p-4 hover:shadow-lg transition-shadow bg-card hover:bg-primary/5 border-transparent hover:border-primary/20">
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 group"
                  >
                    <span className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                      {project.name}
                    </span>
                    <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 transform group-hover:rotate-45 transition-transform" />
                  </a>
                </Card>
              </motion.div>
            ))}
          </div>
          <motion.div variants={itemVariants} className="text-center mt-8">
            <p className="text-muted-foreground">And many more...</p>
          </motion.div>
        </div>
      </motion.section>

      {/* Achievements Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="container mx-auto px-4 py-12 md:py-16"
      >
        <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-8 text-center">Achievements</motion.h2>
        <div className="max-w-4xl mx-auto grid md:grid-cols-3 gap-6">
          {[
            { icon: Award, value: "30+", label: "Client Projects Delivered" },
            { icon: Award, value: "Winner", label: "National Tech Competitions" },
            { icon: GraduationCap, value: "Topper", label: "Class & Symposium Leader" }
          ].map((item, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Card className="p-6 text-center hover:shadow-xl transition-shadow border-primary/10">
                <item.icon className="w-12 h-12 text-primary mx-auto mb-4 animate-bounce duration-3000" />
                <h3 className="text-3xl font-bold mb-2 bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/60">
                  {item.value}
                </h3>
                <p className="text-muted-foreground">{item.label}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Contact Section */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={containerVariants}
        className="bg-gradient-to-b from-background to-primary/5 border-t"
      >
        <div className="container mx-auto px-4 py-12 md:py-16">
          <motion.h2 variants={itemVariants} className="text-3xl md:text-4xl font-bold mb-8 text-center">Get In Touch</motion.h2>
          <div className="max-w-4xl mx-auto">
            <Card className="p-8 md:p-12 overflow-hidden relative">
              <motion.div
                className="absolute inset-0 bg-primary/5 z-0"
                initial={{ scale: 0, opacity: 0 }}
                whileInView={{ scale: 2, opacity: 1 }}
                transition={{ duration: 1 }}
              />
              <div className="relative z-10 grid md:grid-cols-2 gap-8">
                <motion.div variants={itemVariants}>
                  <h3 className="font-semibold mb-4 text-lg">Contact Information</h3>
                  <div className="space-y-4">
                    <motion.a whileHover={{ x: 5 }} href="mailto:teclancwebsolutions@gmail.com" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                      <Mail className="w-5 h-5" />
                      <span className="text-sm">teclancwebsolutions@gmail.com</span>
                    </motion.a>
                    <motion.a whileHover={{ x: 5 }} href="tel:+918056052603" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                      <Phone className="w-5 h-5" />
                      <span className="text-sm">+91 80560 52603</span>
                    </motion.a>
                  </div>
                </motion.div>
                <motion.div variants={itemVariants}>
                  <h3 className="font-semibold mb-4 text-lg">Social Links</h3>
                  <div className="space-y-4">
                    <motion.a
                      whileHover={{ x: 5 }}
                      href="https://www.linkedin.com/in/lokesh-s-b018a424a/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors"
                    >
                      <Linkedin className="w-5 h-5" />
                      <span className="text-sm">LinkedIn Profile</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ x: 5 }}
                      href="https://www.instagram.com/teclanclokesh"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors"
                    >
                      <Instagram className="w-5 h-5" />
                      <span className="text-sm">@teclanclokesh</span>
                    </motion.a>
                  </div>
                </motion.div>
              </div>
              <motion.div variants={itemVariants} className="mt-8 pt-8 border-t text-center relative z-10">
                <p className="text-muted-foreground mb-4">Interested in collaboration or have a project in mind?</p>
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button size="lg" asChild className="shadow-lg hover:shadow-primary/50 transition-shadow">
                    <a href="mailto:teclancwebsolutions@gmail.com">
                      <Mail className="w-4 h-4 mr-2" />
                      Send a Message
                    </a>
                  </Button>
                </motion.div>
              </motion.div>
            </Card>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
