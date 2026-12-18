import { Link } from 'react-router-dom';
import { ArrowUpRight, Construction, ExternalLink } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Reveal from '../components/Reveal';
import { START_STEPS, STEAM_URL } from '../data/content';
import { useSite } from '../context/SiteContext';

export default function GettingStarted() {
  const { config } = useSite();

  const actionFor = (action?: string) => {
    switch (action) {
      case 'steam':
        return { href: STEAM_URL, external: true };
      case 'discord':
        return { href: config.discordUrl, external: true };
      case 'rules':
        return { href: '/rules', external: false };
      case 'home':
        return { href: '/', external: false };
      default:
        return null;
    }
  };

  return (
    <div className="container section">
      <PageHeader
        eyebrow="Getting started"
        title="Your journey starts here."
        lead="New to BloodMoney RP? This guide walks you through everything you need to join the server and start your roleplay story."
      />

      <div className="guide-layout">
        <ol className="steps">
          {START_STEPS.map((step, index) => {
            const action = actionFor(step.action);
            return (
              <Reveal as="li" key={step.step} delay={Math.min(index, 4) * 50}>
                <div className="step">
                  <span className="step-number">{step.step}</span>
                  <div className="step-body">
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                    {action &&
                      (action.external ? (
                        <a
                          href={action.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-sm"
                        >
                          {step.actionText} <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      ) : (
                        <Link to={action.href} className="btn btn-secondary btn-sm">
                          {step.actionText} <ArrowUpRight size={14} aria-hidden="true" />
                        </Link>
                      ))}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </ol>

        <aside className="guide-side">
          <div className="status-card">
            <span className="icon-tile">
              <Construction size={20} aria-hidden="true" />
            </span>
            <p className="eyebrow">Server status</p>
            <h2>{config.status}</h2>
            <p>
              BloodMoney RP is in active development. Systems are being built, tested, and refined. Join the Discord
              to follow progress and get notified when the server goes live.
            </p>
            <dl className="fact-list fact-list-compact">
              <div>
                <dt>Launch target</dt>
                <dd>{config.launchDate}</dd>
              </div>
              <div>
                <dt>Server address</dt>
                <dd>
                  {config.serverIp}:{config.serverPort}
                </dd>
              </div>
            </dl>
            <a href={config.discordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-full">
              Get notified on Discord <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>

          <div className="side-panel">
            <p className="eyebrow">While you wait</p>
            <div className="side-links">
              <Link to="/rules">Read the server rules</Link>
              <Link to="/staff">Meet the staff team</Link>
              <Link to="/shop">Browse the supporter store</Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
