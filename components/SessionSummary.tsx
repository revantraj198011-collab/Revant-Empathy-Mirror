
import React from 'react';

interface SessionSummaryProps {
  summary: string;
  onRestart: () => void;
}

const FormattedContent: React.FC<{ content: string }> = ({ content }) => {
    return (
        <div>
            {content.split('\n').map((line, index) => {
                if (line.startsWith('## ')) {
                    return <h2 key={index} className="text-2xl font-bold text-brand-secondary mt-6 mb-3">{line.substring(3)}</h2>;
                }
                if (line.startsWith('**')) {
                     return <p key={index} className="font-bold text-text-primary mt-2">{line.replace(/\*\*/g, '')}</p>;
                }
                 if (line.match(/^\d\./)) {
                    return <li key={index} className="ml-5 list-item">{line.substring(2).trim()}</li>;
                }
                if (line.startsWith('- **')) {
                    const cleanLine = line.replace(/-\s?\*\*/g, '').replace(/\*\*/g, '');
                    const parts = cleanLine.split(':');
                    return (
                        <p key={index} className="mt-2">
                            <span className="font-semibold text-text-primary">{parts[0]}:</span>
                            <span className="text-text-secondary"> {parts.slice(1).join(':')}</span>
                        </p>
                    );
                }
                if (line.startsWith('- ')) {
                    return <li key={index} className="ml-5 list-disc text-text-secondary">{line.substring(2)}</li>;
                }
                return <p key={index} className="text-text-secondary leading-relaxed">{line}</p>;
            })}
        </div>
    );
};


const SessionSummary: React.FC<SessionSummaryProps> = ({ summary, onRestart }) => {
  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-bg-secondary rounded-2xl shadow-2xl p-8 md:p-12 border border-bg-tertiary">
        <h1 className="text-3xl md:text-4xl font-extrabold text-text-primary mb-6 text-center">
          Session Report
        </h1>

        {summary ? (
             <div className="prose prose-invert max-w-none text-text-secondary">
                <FormattedContent content={summary} />
             </div>
        ) : (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-secondary mx-auto"></div>
            <p className="mt-4 text-text-secondary">Generating your personalized feedback...</p>
          </div>
        )}

        <div className="mt-12 text-center">
          <button
            onClick={onRestart}
            className="bg-brand-primary hover:bg-brand-secondary text-white font-bold py-3 px-8 rounded-lg transition duration-300 ease-in-out transform hover:scale-105"
          >
            Start a New Session
          </button>
        </div>
      </div>
    </div>
  );
};

export default SessionSummary;
