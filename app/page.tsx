import Navbar from "@/components/Navbar";
import IrisIntro from "@/components/ui/iris-intro";
import Hero from "@/components/Hero";
import Projects from "@/components/Projects";
import Skills from "@/components/Skills";
import Journey from "@/components/Journey";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <IrisIntro length={1}>
          <Hero />
        </IrisIntro>
        <div className="relative z-20">
          <Projects />
          <Skills />
          <Journey />
          <Contact />
        </div>
      </main>
      <Footer />
    </>
  );
}
