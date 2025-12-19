import React from 'react';
import './AnimatedGridBackground.css';

interface AnimatedGridBackgroundProps {
    children?: React.ReactNode;
}

const AnimatedGridBackground: React.FC<AnimatedGridBackgroundProps> = ({ children }) => {
    return (
        <div className="animated-grid-container">
            {/* Animated grid lines */}
            <div className="grid-background">
                {/* Vertical lines */}
                <div className="grid-lines vertical">
                    {Array.from({ length: 20 }).map((_, i) => (
                        <div
                            key={`v-${i}`}
                            className="grid-line"
                            style={{
                                animationDelay: `${i * 0.1}s`,
                                left: `${(i + 1) * 5}%`
                            }}
                        />
                    ))}
                </div>
                {/* Horizontal lines */}
                <div className="grid-lines horizontal">
                    {Array.from({ length: 15 }).map((_, i) => (
                        <div
                            key={`h-${i}`}
                            className="grid-line"
                            style={{
                                animationDelay: `${i * 0.15}s`,
                                top: `${(i + 1) * 6.67}%`
                            }}
                        />
                    ))}
                </div>
                {/* Glowing intersection points */}
                <div className="grid-intersections">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div
                            key={`glow-${i}`}
                            className="grid-glow"
                            style={{
                                animationDelay: `${i * 0.5}s`,
                                left: `${15 + Math.random() * 70}%`,
                                top: `${15 + Math.random() * 70}%`
                            }}
                        />
                    ))}
                </div>
                {/* Scanning line effect */}
                <div className="scan-line"></div>
            </div>
            {/* Content overlay */}
            <div className="grid-content">
                {children}
            </div>
        </div>
    );
};

export default AnimatedGridBackground;
