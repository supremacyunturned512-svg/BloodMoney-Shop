import { Link } from 'react-router-dom';
import { ExternalLink, Handshake, Scale, ShieldCheck, Wrench, Coins, Swords, Gavel, Puzzle } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Reveal from '../components/Reveal';
import { useSite } from '../context/SiteContext';

const PHILOSOPHY = [
  {
    icon: Handshake,
    title: 'Community first',
    text: "Every feature, every rule, every decision runs through one filter: does this improve the player experience? If not, it doesn't ship.",
  },
  {
    icon: Scale,
    title: 'No pay-to-win',
    text: 'Supporter ranks provide cosmetic perks and convenience — never gameplay advantages. Skill and dedication matter more than wallet size.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparency',
    text: 'We communicate openly about development, changes, and challenges. No hidden agendas, no mystery nerfs, no silent bans.',
  },
  {
    icon: Wrench,
    title: 'Active development',
    text: 'BloodMoney RP is not a "set it and forget it" server. We constantly iterate, improve, and respond to community feedback.',
  },
];

const BUILDING = [
  {
    icon: Coins,
    title: 'Custom economy',
    text: 'A player-driven market where trading, looting, and hustling create real value. Not just inflated numbers.',
  },
  {
    icon: Swords,
    title: 'Faction system',
    text: 'Form crews, claim territory, wage wars, and build empires. Real stakes, real consequences.',
  },
  {
    icon: Gavel,
    title: 'Law & order',
    text: 'Police and criminal gameplay with meaningful interactions, arrests, court systems, and more.',
  },
  {
    icon: Puzzle,
    title: 'Original plugins',
    text: 'Every plugin is developed in-house specifically for BMRP. No generic, recycled systems.',
  },
];

export default function About() {
  const { config } = useSite();
  return (
    <div className="container section">
      <PageHeader
        eyebrow="About BloodMoney RP"
        title="Built from experience. Run for players."
        lead="BloodMoney RP is an upcoming Unturned roleplay server built from the ground up by experienced developers and community managers who have seen what works — and what destroys communities."
      />

      <div className="prose-grid">
        <div className="prose">
          <p>
            Our owner has worked on some of the most recognized Unturned servers in the community. After witnessing
            toxic management, admin abuse, and servers that prioritized profit over players, we decided to build
            something different.
          </p>
          <p>
            Every system in BloodMoney RP is developed in-house. We don&apos;t copy-paste plugins. We don&apos;t
            follow trends blindly. We build what makes sense for a sustainable, fair, and engaging roleplay
            experience.
          </p>
        </div>
        <aside className="side-panel">
          <p className="eyebrow">Quick facts</p>
          <dl className="fact-list">
            <div>
              <dt>Game</dt>
              <dd>Unturned</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>Roleplay · PvP · Economy</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{config.status}</dd>
            </div>
            <div>
              <dt>Launch target</dt>
              <dd>{config.launchDate}</dd>
            </div>
          </dl>
          <Link to="/getting-started" className="btn btn-secondary btn-full">
            How to get started
          </Link>
        </aside>
      </div>

      <div className="divider" />

      <div className="section-head">
        <p className="eyebrow">Our philosophy</p>
        <h2>What drives every decision</h2>
      </div>
      <div className="grid-4">
        {PHILOSOPHY.map((item, index) => {
          const Icon = item.icon;
          return (
            <Reveal key={item.title} delay={index * 60}>
              <article className="info-card">
                <span className="icon-tile">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            </Reveal>
          );
        })}
      </div>

      <div className="divider" />

      <div className="section-head">
        <p className="eyebrow">What we&apos;re building</p>
        <h2>Core features at launch and beyond</h2>
      </div>
      <div className="grid-2 feature-grid">
        {BUILDING.map((item, index) => {
          const Icon = item.icon;
          return (
            <Reveal key={item.title} delay={(index % 2) * 60}>
              <article className="feature-row">
                <span className="icon-tile">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>

      <div className="cta-panel cta-panel-spaced">
        <div>
          <p className="eyebrow">Want to know more?</p>
          <h2>Join the community</h2>
          <p>Chat with the team, follow development, and get updates in our Discord server.</p>
        </div>
        <div className="cta-actions">
          <a href={config.discordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg">
            Join Discord <ExternalLink size={16} aria-hidden="true" />
          </a>
          <Link to="/staff" className="btn btn-secondary btn-lg">
            Meet the team
          </Link>
        </div>
      </div>
    </div>
  );
}
