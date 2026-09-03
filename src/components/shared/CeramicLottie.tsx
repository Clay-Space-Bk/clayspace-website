"use client";
import Lottie from "lottie-react";
import { useEffect, useState } from "react";

interface CeramicLottieProps {
    className?: string;
    loop?: boolean;
    style?: React.CSSProperties;
}

/**
 * Plays the ceramic-collection Lottie art (public/assets/lottie/ceramic-collection.json).
 * Loaded at runtime so the large JSON stays out of the JS bundle.
 */
const CeramicLottie: React.FC<CeramicLottieProps> = ({ className = "", loop = true, style }) => {
    const [data, setData] = useState<object | null>(null);

    useEffect(() => {
        let alive = true;
        fetch("/assets/lottie/ceramic-collection.json")
            .then((r) => r.json())
            .then((json) => { if (alive) setData(json); })
            .catch(() => { });
        return () => { alive = false; };
    }, []);

    if (!data) return null;
    return <Lottie animationData={data} loop={loop} autoplay className={className} style={style} />;
};

export default CeramicLottie;
