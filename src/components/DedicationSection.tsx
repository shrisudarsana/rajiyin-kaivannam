import React from 'react';
import { motion } from 'framer-motion';
import { KolamDiamondMark, KolamDivider } from './KolamMotif';

const EASE = [0.22, 1, 0.36, 1] as const;

export const DedicationSection: React.FC = () => {
  return (
    <section id="rajiyin-kaivannam" className="dedication-section">
      <div className="container-wide dedication-grid dedication-grid--centered">
        <motion.div
          className="dedication-copy"
          initial={{ opacity: 0.9, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          <div className="section-kicker">
            <KolamDiamondMark size={14} className="hero-kicker-icon" />
            <span className="ui-label">Dedication</span>
          </div>

          <p className="section-tamil-sub tamil-text">அர்ப்பணிப்பு</p>

          <h2 className="dedication-heading">
            Behind Every Colour, There Is a Story.
          </h2>

          <KolamDivider className="dedication-divider" />

          <div className="dedication-prose">
            <p className="dedication-lead">
              Long before the day begins, Raji meets the stillness with rice flour, vibrant
              pigments, and extraordinary patience.
            </p>
            <p>
              A kolam is never created to last forever — by evening, footsteps soften its
              lines and wind carries away its dust. Yet in the quiet grace of its making lives
              everything deeply cherished: steady care, an instinctive eye for colour, and an
              enduring love for Tamil tradition passed gently from heart to threshold.
            </p>
            <p>
              <em>Rajiyin Kaivannam</em> is a small, permanent gallery gathered in gratitude so
              that her ephemeral creations may remain — unhurried, luminous, and remembered
              with warmth across every season to come.
            </p>
          </div>

          <div className="dedication-signature">
            <span className="dedication-sig-rule" aria-hidden="true" />
            <div>
              <p className="dedication-sig-tamil tamil-text">ராஜியின் கைவண்ணம்</p>
              <p className="dedication-sig-note">
                Preserved with love — celebrating the artistry of Raji&rsquo;s hands.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
