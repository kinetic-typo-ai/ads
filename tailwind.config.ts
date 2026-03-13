import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ["var(--font-plus-jakarta)", "sans-serif"],
            },
            colors: {
                brand: {
                    purple: "#8b5cf6",
                    blue: "#3b82f6",
                    pink: "#ec4899",
                },
            },
            backgroundImage: {
                "gradient-brand": "linear-gradient(135deg, #ec4899 0%, #8b5cf6 50%, #3b82f6 100%)",
            },
        },
    },
    plugins: [],
};
export default config;
