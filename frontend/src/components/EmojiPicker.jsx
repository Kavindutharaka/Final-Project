import React, { useRef, useEffect } from 'react';
import { Box, Paper, ButtonBase, Typography } from '@mui/material';

const EMOJI_ROWS = [
  ['😀','😂','😍','🥰','😎','🤩','😭','😅'],
  ['❤️','🔥','✨','💯','👍','👏','🙌','🎉'],
  ['😮','😢','😡','🤔','🥺','😴','🤗','😏'],
  ['🌸','🌟','💫','🎨','🦋','🌈','🍀','👾'],
];

const EmojiPicker = ({ open, onSelect, onClose, anchorRef }) => {
  const pickerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (
        pickerRef.current && !pickerRef.current.contains(e.target) &&
        anchorRef?.current && !anchorRef.current.contains(e.target)
      ) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  return (
    <Paper
      ref={pickerRef}
      elevation={12}
      sx={{
        position: 'absolute',
        bottom: '100%',
        left: 0,
        mb: 1,
        zIndex: 300,
        background: 'rgba(15,6,36,0.98)',
        border: '1px solid rgba(147,51,234,0.4)',
        borderRadius: 2,
        p: '8px',
        width: 'fit-content',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      }}
    >
      {EMOJI_ROWS.map((row, ri) => (
        <Box key={ri} sx={{ display: 'flex', gap: '2px', mb: ri < EMOJI_ROWS.length - 1 ? '2px' : 0 }}>
          {row.map((emoji) => (
            <ButtonBase
              key={emoji}
              onClick={() => { onSelect(emoji); onClose(); }}
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform 0.1s, background 0.1s',
                '&:hover': { transform: 'scale(1.25)', background: 'rgba(168,85,247,0.18)' },
              }}
            >
              <Typography component="span" sx={{ fontSize: '1.25rem', lineHeight: 1, userSelect: 'none' }}>
                {emoji}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      ))}
    </Paper>
  );
};

export default EmojiPicker;
