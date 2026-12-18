import { useState } from 'react';
import { ArrowLeft, AtSign, BadgeCheck, Briefcase, UserRound } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Reveal from '../components/Reveal';
import { STAFF_MEMBERS, type StaffMember } from '../data/content';
import { initials } from '../lib/format';

export default function Staff() {
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const leadership = STAFF_MEMBERS.filter((m) => m.tier === 'leadership');
  const team = STAFF_MEMBERS.filter((m) => m.tier === 'team');

  if (selected) {
    return (
      <div className="container section">
        <button type="button" className="btn btn-secondary btn-sm back-btn" onClick={() => setSelected(null)}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to the team
        </button>
        <article className="staff-profile">
          <header className="staff-profile-head">
            <span className="avatar avatar-xl">
              {selected.name ? initials(selected.name) : <UserRound size={30} aria-hidden="true" />}
            </span>
            <div>
              <p className="eyebrow">Staff profile</p>
              <h1>{selected.name || selected.role}</h1>
              <span className="role-chip">{selected.role}</span>
            </div>
          </header>
          <div className="staff-profile-body">
            <section>
              <h3>
                <UserRound size={17} aria-hidden="true" /> About
              </h3>
              <p>{selected.bio}</p>
            </section>
            <section>
              <h3>
                <Briefcase size={17} aria-hidden="true" /> Responsibilities
              </h3>
              <p>{selected.responsibilities}</p>
            </section>
            <section>
              <h3>
                <AtSign size={17} aria-hidden="true" /> Contact
              </h3>
              <p>{selected.contact}</p>
            </section>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="container section">
      <PageHeader
        eyebrow="Staff"
        title="Meet the team"
        lead="The people behind BloodMoney RP. Click any card to read a full profile and responsibilities."
      />

      <div className="section-head section-head-sm">
        <p className="eyebrow">Leadership</p>
        <h2>Who runs the server</h2>
      </div>
      <div className="grid-2 leadership-grid">
        {leadership.map((member, index) => (
          <Reveal key={member.key} delay={index * 70}>
            <button type="button" className="staff-card staff-card-lg" onClick={() => setSelected(member)}>
              <span className="avatar avatar-lg">
                {member.name ? initials(member.name) : <UserRound size={26} aria-hidden="true" />}
              </span>
              <span className="staff-card-info">
                {member.name && <span className="staff-name">{member.name}</span>}
                <span className="role-chip">{member.role}</span>
                <span className="staff-bio">{member.bio}</span>
                <span className="staff-more">
                  <BadgeCheck size={14} aria-hidden="true" /> View full profile
                </span>
              </span>
            </button>
          </Reveal>
        ))}
      </div>

      <div className="section-head section-head-sm">
        <p className="eyebrow">Team</p>
        <h2>Directors &amp; administration</h2>
      </div>
      <div className="grid-3">
        {team.map((member, index) => (
          <Reveal key={member.key} delay={index * 70}>
            <button type="button" className="staff-card" onClick={() => setSelected(member)}>
              <span className="avatar avatar-md">
                {member.name ? initials(member.name) : <UserRound size={20} aria-hidden="true" />}
              </span>
              <span className="staff-card-info">
                {member.name && <span className="staff-name">{member.name}</span>}
                <span className="role-chip">{member.role}</span>
                <span className="staff-bio staff-bio-clamp">{member.bio}</span>
                <span className="staff-more">
                  <BadgeCheck size={14} aria-hidden="true" /> View full profile
                </span>
              </span>
            </button>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
