import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Quote, BookOpen } from "lucide-react";

const bibleVerses = [
    { text: "For I know the plans I have for you, plans to prosper you and not to harm you, plans to give you hope and a future.", ref: "Jeremiah 29:11" },
    { text: "I can do all this through him who gives me strength.", ref: "Philippians 4:13" },
    { text: "Trust in the LORD with all your heart and lean not on your own understanding.", ref: "Proverbs 3:5" },
    { text: "The LORD is my shepherd, I lack nothing.", ref: "Psalm 23:1" },
    { text: "But the fruit of the Spirit is love, joy, peace, forbearance, kindness, goodness, faithfulness.", ref: "Galatians 5:22" },
    { text: "Be strong and courageous. Do not be afraid; do not be discouraged, for the LORD your God will be with you wherever you go.", ref: "Joshua 1:9" },
    { text: "And we know that in all things God works for the good of those who love him, who have been called according to his purpose.", ref: "Romans 8:28" },
    { text: "Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.", ref: "Philippians 4:6" },
    { text: "The name of the LORD is a fortified tower; the righteous run to it and are safe.", ref: "Proverbs 18:10" },
    { text: "But those who hope in the LORD will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint.", ref: "Isaiah 40:31" },
];

export const DailyVerse = () => {
    const [verse, setVerse] = useState(bibleVerses[0]);

    useEffect(() => {
        // Use the current date to select a verse so it changes daily
        const today = new Date();
        const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
        const verseIndex = dayOfYear % bibleVerses.length;
        setVerse(bibleVerses[verseIndex]);
    }, []);

    return (
        <Card className="bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-100 shadow-sm overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5">
                <BookOpen className="w-24 h-24 text-indigo-900" />
            </div>
            <CardContent className="p-6 relative z-10">
                <div className="flex flex-col items-center text-center space-y-3">
                    <Quote className="w-8 h-8 text-indigo-400 opacity-50 mb-1" />
                    <p className="text-lg md:text-xl font-medium text-slate-800 italic font-serif leading-relaxed px-4">
                        "{verse.text}"
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                        <div className="h-px w-8 bg-indigo-300"></div>
                        <span className="text-indigo-700 font-semibold text-sm tracking-wide uppercase">{verse.ref}</span>
                        <div className="h-px w-8 bg-indigo-300"></div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};
