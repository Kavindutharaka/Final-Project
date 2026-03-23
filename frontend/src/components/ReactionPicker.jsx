import React, { useState, useRef } from 'react';
import { Box, Typography, Tooltip, ButtonBase } from '@mui/material';
import ThumbUpAltIcon from '@mui/icons-material/ThumbUpAlt';
import ThumbUpOffAltIcon from '@mui/icons-material/ThumbUpOffAlt';

// Reaction definitions
export const REACTIONS = [
  { type: 'like',  emoji: '👍', label: 'Like' },
  { type: 'love',  emoji: '❤️', label: 'Love' },
  { type: 'haha',  emoji: '😂', label: 'Haha' },
  { type: 'wow',   emoji: '😮', label: 'Wow'  },
  { type: 'sad',   emoji: '😢', label: 'Sad'  },
  { type: 'angry', emoji: '😡', label: 'Angry'},
];

export const reactionEmoji = (type) => REACTIONS.find((r) => r.type === type)?.emoji || '👍';

/**
 * ReactionPicker — shows a "Like" button. Hover (or click on mobile) reveals
 * the full emoji picker popup. Clicking an emoji adds/changes the reaction;
 * clicking the current reaction again removes it.
 */
const ReactionPicker = ({ userReaction, reactionCount, reactionSummary, onReact, disabled }) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const hoverTimeout = useRef(null);

  const handleMouseEnter = () => {
    clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setPickerOpen(true), 300);
  };

  const handleMouseLeave = () => {
    clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setPickerOpen(false), 300);
  };

  const handlePickerMouseEnter = () => {
    clearTimeout(hoverTimeout.current);
  };

  const handlePickerMouseLeave = () => {
    hoverTimeout.current = setTimeout(() => setPickerOpen(false), 200);
  };

  const handleReact = (type) => {
    if (disabled) return;
    // Clicking the current reaction again = remove (send null)
    const newType = userReaction === type ? null : type;
    onReact(newType);
    setPickerOpen(false);
  };

  // Quick-like: click the main button without hovering
  const handleMainClick = () => {
    if (pickerOpen) return; // picker already open — let the user choose
    if (disabled) return;
    handleReact(userReaction ? userReaction : 'like');
  };

  // Top 2 reaction types for the summary badge
  const topTypes = reactionSummary?.topTypes || [];
  const total = reactionCount || 0;

  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      {/* Emoji picker popup */}
      {pickerOpen && (
        <Box
          onMouseEnter={handlePickerMouseEnter}
          onMouseLeave={handlePickerMouseLeave}
          sx={{
            position: 'absolute',
            bottom: 'calc(100% + 8px)',
            left: 0,
            display: 'flex',
            gap: 0.5,
            background: 'rgba(30, 10, 60, 0.97)',
            border: '1px solid rgba(147, 51, 234, 0.4)',
            borderRadius: 6,
            px: 1,
            py: 0.75,
            boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
            zIndex: 100,
            whiteSpace: 'nowrap',
          }}
        >
          {REACTIONS.map((r) => (
            <Tooltip key={r.type} title={r.label} placement="top" arrow>
              <ButtonBase
                onClick={() => handleReact(r.type)}
                sx={{
                  fontSize: '1.6rem',
                  borderRadius: '50%',
                  p: 0.5,
                  lineHeight: 1,
                  transition: 'transform 0.15s',
                  outline: userReaction === r.type ? '2px solid #a855f7' : 'none',
                  '&:hover': { transform: 'scale(1.4)' },
                }}
              >
                {r.emoji}
              </ButtonBase>
            </Tooltip>
          ))}
        </Box>
      )}

      {/* Main reaction button */}
      <ButtonBase
        onClick={handleMainClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        disabled={disabled}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1.5,
          py: 0.75,
          borderRadius: 2,
          color: userReaction ? '#a855f7' : 'rgba(255,255,255,0.7)',
          border: '1px solid',
          borderColor: userReaction ? 'rgba(168, 85, 247, 0.5)' : 'rgba(255,255,255,0.15)',
          background: userReaction ? 'rgba(168,85,247,0.12)' : 'transparent',
          transition: 'all 0.2s',
          '&:hover': {
            background: 'rgba(168,85,247,0.15)',
            borderColor: 'rgba(168,85,247,0.5)',
            color: '#a855f7',
          },
          '&:disabled': { opacity: 0.5 },
        }}
      >
        {userReaction ? (
          <Typography sx={{ fontSize: '1.1rem', lineHeight: 1 }}>{reactionEmoji(userReaction)}</Typography>
        ) : (
          <ThumbUpOffAltIcon sx={{ fontSize: 18 }} />
        )}
        <Typography variant="body2" fontWeight={userReaction ? 700 : 400} sx={{ fontSize: '0.82rem' }}>
          {userReaction
            ? REACTIONS.find((r) => r.type === userReaction)?.label || 'Like'
            : 'Like'}
        </Typography>
      </ButtonBase>

      {/* Reaction summary: top emojis + count */}
      {total > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, ml: 1 }}>
          {topTypes.map((t) => (
            <Typography key={t} sx={{ fontSize: '0.95rem', lineHeight: 1 }}>
              {reactionEmoji(t)}
            </Typography>
          ))}
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', ml: 0.25 }}>
            {total}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default ReactionPicker;
