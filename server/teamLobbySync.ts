import type { DatabaseSync } from 'node:sqlite';
import type { BoardMember, EditorPermission } from '../src/utils/journalLogic.ts';
import { generateId } from './security.ts';

export type EditorialStaffRole = 'managing_editor' | 'editor' | 'reviewer';

export interface TeamLobbySyncInput {
  userUid?: string;
  sourceEmail?: string;
  name: string;
  role: EditorialStaffRole;
  permissions?: EditorPermission[];
  designation?: string;
  qualifications?: string;
  affiliation?: string;
  expertise?: string[];
  bio?: string;
  profileUrl?: string;
}

export function buildEditorTeamBio(params: {
  bio?: string;
  statement?: string;
  experience?: string;
  qualifications?: string;
  designation?: string;
  affiliation?: string;
  expertise?: string[];
}): string {
  const existingBio = (params.bio || '').trim();
  if (existingBio) return existingBio.slice(0, 1200);

  const parts: string[] = [];
  const experience = (params.experience || '').trim();
  const statement = (params.statement || '').trim();

  if (experience) {
    parts.push(experience);
  }
  if (statement && statement !== experience) {
    parts.push(statement);
  }

  if (parts.length > 0) {
    return parts.join(' ').slice(0, 1200);
  }

  const qual = (params.qualifications || '').trim();
  const desig = (params.designation || '').trim();
  const affil = (params.affiliation || '').trim();
  const areas = (params.expertise || []).filter(Boolean).slice(0, 4);

  const fallbackBits: string[] = [];
  if (desig && affil) {
    fallbackBits.push(`${desig} at ${affil}.`);
  } else if (desig) {
    fallbackBits.push(`${desig}.`);
  } else if (affil) {
    fallbackBits.push(`Affiliated with ${affil}.`);
  }
  if (qual) {
    fallbackBits.push(`Qualifications: ${qual}.`);
  }
  if (areas.length > 0) {
    fallbackBits.push(`Areas of legal focus: ${areas.join(', ')}.`);
  }

  return fallbackBits.join(' ').slice(0, 1200);
}

function resolveLobbySectionAndTitle(
  role: EditorialStaffRole,
  permissions: EditorPermission[] = [],
  designation = ''
): { section: BoardMember['section']; roleTitle: string; displayOrder: number } {
  const cleanDesig = designation.trim();
  const suffix = cleanDesig ? ` · ${cleanDesig}` : '';

  if (role === 'managing_editor' || permissions.includes('managing_editor')) {
    return {
      section: 'Leadership',
      roleTitle: `Managing Editor${suffix}`.slice(0, 140),
      displayOrder: 20,
    };
  }

  if (role === 'reviewer') {
    return {
      section: 'Peer Review Panel',
      roleTitle: `Peer Reviewer${suffix}`.slice(0, 140),
      displayOrder: 60,
    };
  }

  const tracks: string[] = [];
  if (permissions.includes('research_paper_editor')) tracks.push('Research Paper Editor');
  if (permissions.includes('legal_article_editor')) tracks.push('Legal Article Editor');
  if (permissions.includes('blog_editor')) tracks.push('Blog Editor');

  let baseTitle = 'Editorial Board Member';
  if (tracks.length === 1) {
    baseTitle = tracks[0];
  } else if (tracks.length === 2) {
    baseTitle = `${tracks[0].replace(' Editor', '')} & ${tracks[1]}`;
  } else if (tracks.length >= 3) {
    baseTitle = 'Senior Legal Editor (Papers, Articles & Blogs)';
  }

  return {
    section: 'Editorial Board',
    roleTitle: `${baseTitle}${suffix}`.slice(0, 140),
    displayOrder: 40,
  };
}

function normalizeHttpProfileUrl(url?: string): string {
  const trimmed = (url || '').trim().slice(0, 300);
  if (!trimmed) return '';
  return /^https?:\/\/.+/i.test(trimmed) ? trimmed : '';
}

export function upsertTeamLobbyMember(db: DatabaseSync, input: TeamLobbySyncInput): void {
  const cleanUid = (input.userUid || '').trim();
  const cleanEmail = (input.sourceEmail || '').trim().toLowerCase();
  const cleanName = (input.name || '').trim().slice(0, 160);

  if (!cleanName || (!cleanUid && !cleanEmail)) return;

  const { section, roleTitle, displayOrder } = resolveLobbySectionAndTitle(
    input.role,
    input.permissions || [],
    input.designation || ''
  );

  const cleanAffiliation = (input.affiliation || '').trim().slice(0, 240);
  const cleanQualifications = (input.qualifications || '').trim().slice(0, 240);
  const cleanExpertise = (input.expertise || [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 10);
  const cleanProfileUrl = normalizeHttpProfileUrl(input.profileUrl);
  const cleanBio = (input.bio || '').trim().slice(0, 1200);
  const nowIso = new Date().toISOString();

  let existing: Record<string, unknown> | undefined;
  if (cleanUid) {
    existing = db
      .prepare('SELECT * FROM board_members WHERE user_uid = ? LIMIT 1')
      .get(cleanUid) as Record<string, unknown> | undefined;
  }
  if (!existing && cleanEmail) {
    existing = db
      .prepare('SELECT * FROM board_members WHERE LOWER(source_email) = ? LIMIT 1')
      .get(cleanEmail) as Record<string, unknown> | undefined;
  }

  if (existing) {
    const mergedUid = cleanUid || String(existing.user_uid || '');
    const mergedEmail = cleanEmail || String(existing.source_email || '');
    const mergedAffil = cleanAffiliation || String(existing.affiliation || '');
    const mergedQual = cleanQualifications || String(existing.qualifications || '');
    const mergedBio = cleanBio || String(existing.bio || '');
    const mergedProfileUrl = cleanProfileUrl || String(existing.profile_url || '');
    const mergedExpertiseJson =
      cleanExpertise.length > 0
        ? JSON.stringify(cleanExpertise)
        : String(existing.expertise_json || '[]');

    db.prepare(
      `UPDATE board_members
       SET name = ?, role_title = ?, section = ?, affiliation = ?, bio = ?,
           display_order = ?, user_uid = ?, source_email = ?, expertise_json = ?,
           qualifications = ?, profile_url = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      cleanName,
      roleTitle,
      section,
      mergedAffil,
      mergedBio,
      displayOrder,
      mergedUid,
      mergedEmail,
      mergedExpertiseJson,
      mergedQual,
      mergedProfileUrl,
      nowIso,
      String(existing.id)
    );
    return;
  }

  const id = generateId('brd');
  db.prepare(
    `INSERT INTO board_members (
      id, name, role_title, section, affiliation, bio, display_order,
      user_uid, source_email, expertise_json, qualifications, profile_url,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    cleanName,
    roleTitle,
    section,
    cleanAffiliation,
    cleanBio,
    displayOrder,
    cleanUid,
    cleanEmail,
    JSON.stringify(cleanExpertise),
    cleanQualifications,
    cleanProfileUrl,
    nowIso,
    nowIso
  );
}

export function removeTeamLobbyMember(
  db: DatabaseSync,
  identity: { userUid?: string; email?: string }
): void {
  const cleanUid = (identity.userUid || '').trim();
  const cleanEmail = (identity.email || '').trim().toLowerCase();

  if (cleanUid) {
    db.prepare('DELETE FROM board_members WHERE user_uid = ?').run(cleanUid);
  }
  if (cleanEmail) {
    db.prepare('DELETE FROM board_members WHERE LOWER(source_email) = ?').run(cleanEmail);
  }
}
