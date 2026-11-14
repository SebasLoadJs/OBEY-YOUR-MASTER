'use strict';

const { cardMedia } = require('./media');
const { renderV6ProfileCard, formatCardDateEs } = require('./v6');

/**
 * Renders the user rank/profile card using the approved Canvas V6 User Profile
 * layout (1772x886 PNG), resolving avatar URLs safely through cardMedia.
 */
module.exports = async function renderRankCard(xp = {}) {
  let avatarBuffer = Buffer.isBuffer(xp.avatarBuffer)
    ? xp.avatarBuffer
    : Buffer.isBuffer(xp.avatar)
      ? xp.avatar
      : null;

  if (!avatarBuffer && typeof xp.avatar === 'string' && xp.avatar.trim()) {
    avatarBuffer = await cardMedia.optional(xp.avatar);
  }

  return renderV6ProfileCard({
    ...xp,
    avatarBuffer,
    accountCreatedAt: xp.accountCreatedAt || (xp.createdTimestamp ? formatCardDateEs(xp.createdTimestamp) : undefined),
    joinedAt: xp.joinedAt || (xp.joinedTimestamp ? formatCardDateEs(xp.joinedTimestamp) : undefined),
  });
};
