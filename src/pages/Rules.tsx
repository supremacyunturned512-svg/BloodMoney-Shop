import { useState } from 'react';
import { ChevronDown, ExternalLink, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { RULE_SECTIONS } from '../data/content';
import { useSite } from '../context/SiteContext';

export default function Rules() {
  const [open, setOpen] = useState<number[]>([0]);
  const { config } = useSite();

  const toggle = (index: number) => {
    setOpen((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]));
  };

  return (
    <div className="container section">
      <PageHeader
        eyebrow="Laws & rules"
        title="Know the rules. Play fair."
        lead="These rules apply to all players, staff, and community members. Ignorance of the rules is not an excuse for breaking them. Consequences range from warnings to permanent bans depending on severity."
      />

      <div className="rules-list">
        {RULE_SECTIONS.map((section, index) => {
          const isOpen = open.includes(index);
          const panelId = `rule-panel-${index}`;
          return (
            <section key={section.title} className={`accordion ${isOpen ? 'is-open' : ''}`}>
              <h2 className="accordion-heading">
                <button
                  type="button"
                  className="accordion-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(index)}
                >
                  <span className="accordion-number">{String(index + 1).padStart(2, '0')}</span>
                  <span className="accordion-title-wrap">
                    <span className="accordion-title">{section.title}</span>
                    <span className="accordion-summary">{section.summary}</span>
                  </span>
                  <ChevronDown size={18} aria-hidden="true" className="accordion-chevron" />
                </button>
              </h2>
              <div id={panelId} className="accordion-panel" hidden={!isOpen}>
                <ol className="rule-items">
                  {section.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ol>
              </div>
            </section>
          );
        })}
      </div>

      <div className="cta-panel cta-panel-spaced">
        <div>
          <p className="eyebrow">Questions about the rules?</p>
          <h2>Ask staff on Discord</h2>
          <p>Use the #support channel and a staff member will get back to you.</p>
        </div>
        <div className="cta-actions">
          <a href={config.discordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg">
            Join Discord <ExternalLink size={16} aria-hidden="true" />
          </a>
        </div>
      </div>

      <p className="fine-print">
        <ShieldCheck size={15} aria-hidden="true" /> Rules can be updated as the server develops. The Discord
        announcement channel always has the latest version.
      </p>
    </div>
  );
}
