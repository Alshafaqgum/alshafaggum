import React from 'react';

const UNITED_GUM_REGEX = /(United Arab Gum(?:\s+(?:Company|Co\.|SPC))?|United Gum|الصمغ العربي المتحد|يونايتد أراب جم|يونايتد اراب جم|الشركة العربية المتحدة للصمغ|المتحدة للصمغ العربي|يونايتد جم)/gi;

export function LinkedText({ text }: { text: string }) {
  if (!text) return null;
  const parts = text.split(UNITED_GUM_REGEX);

  return (
    <>
      {parts.map((part, index) => {
        if (!part) return null;
        const isMatch = /^(United Arab Gum(?:\s+(?:Company|Co\.|SPC))?|United Gum|الصمغ العربي المتحد|يونايتد أراب جم|يونايتد اراب جم|الشركة العربية المتحدة للصمغ|المتحدة للصمغ العربي|يونايتد جم)$/i.test(part);
        if (isMatch) {
          return (
            <a
              key={index}
              href="https://www.unitedgum.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium hover:opacity-80 transition-opacity"
            >
              {part}
            </a>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </>
  );
}
