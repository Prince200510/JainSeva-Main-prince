import React from "react";
import logo from "../assets/jainseva_logo.png"; 

const SplashScreen = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-[#f5fafd] to-[#e6f0ec]">
      <div className="w-48 h-48 flex items-center justify-center mb-6">
        <img src={logo} alt="Jain Seva Logo" className="w-full h-full object-contain" />
      </div>
      <h1 className="text-3xl font-semibold text-[#5b7c6e] tracking-wide">Jain Seva</h1>
    </div>
  );
};

export default SplashScreen;
