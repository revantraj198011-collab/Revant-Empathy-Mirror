
import React from 'react';
import { Scenario } from '../types';
import { BriefcaseIcon, UsersIcon, PresentationChartBarIcon } from './icons';

interface ScenarioSelectorProps {
  onSelectScenario: (scenario: Scenario) => void;
}

const scenarios = [
  {
    type: Scenario.JobInterview,
    title: 'Job Interview',
    description: 'Project confidence and enthusiasm for your next big role.',
    icon: <BriefcaseIcon className="w-10 h-10 text-brand-secondary" />,
  },
  {
    type: Scenario.ConflictResolution,
    title: 'Difficult Conversation',
    description: 'Practice staying calm and clear under pressure.',
    icon: <UsersIcon className="w-10 h-10 text-brand-secondary" />,
  },
  {
    type: Scenario.PublicSpeaking,
    title: 'Public Speaking',
    description: 'Engage your audience and deliver a memorable presentation.',
    icon: <PresentationChartBarIcon className="w-10 h-10 text-brand-secondary" />,
  },
];

const ScenarioSelector: React.FC<ScenarioSelectorProps> = ({ onSelectScenario }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
      <header className="mb-12">
        <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mb-2">
          Welcome to your <span className="text-brand-secondary">Empathy Mirror</span>
        </h1>
        <p className="text-lg md:text-xl text-text-secondary max-w-2xl mx-auto">
          I am Revant, your personal AI communication coach. Select a scenario below to begin your practice session.
        </p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-5xl">
        {scenarios.map((scenario) => (
          <button
            key={scenario.type}
            onClick={() => onSelectScenario(scenario.type)}
            className="group bg-bg-secondary p-8 rounded-2xl border border-bg-tertiary hover:border-brand-secondary transform hover:-translate-y-2 transition-all duration-300 ease-in-out text-left flex flex-col items-start"
          >
            <div className="p-3 bg-bg-primary rounded-xl mb-4 border border-bg-tertiary">
                {scenario.icon}
            </div>
            <h2 className="text-2xl font-bold text-text-primary mb-2">{scenario.title}</h2>
            <p className="text-text-secondary flex-grow">{scenario.description}</p>
             <span className="mt-6 text-brand-secondary font-semibold opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              Select &rarr;
            </span>
          </button>
        ))}
      </div>
       <footer className="mt-16 text-sm text-slate-500">
        <p>Your privacy is paramount. All analysis is ephemeral and never stored.</p>
      </footer>
    </div>
  );
};

export default ScenarioSelector;
