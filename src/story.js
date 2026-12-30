export function createStorySystem({ onCluesChanged, onMoodShift }) {
  const discoveredClues = new Set();

  function addClue(id) {
    if (!discoveredClues.has(id)) {
      discoveredClues.add(id);
      onCluesChanged(discoveredClues.size, 3);
    }
  }

  const nodes = {
    meera: {
      speaker: 'Archivist Meera',
      sub: 'शिल्प-संग्राहक',
      text:
        'Welcome to Kailasa Nagari. Our architects carved this sanctuary in the spirit of Ajanta and Ellora, while lining Rajpath Boulevard with modern sandstone residences. Three ancient stone inscriptions are hidden around the plaza—find them before entering the sanctum.',
      choices: [
        {
          label: 'Tell me about the Ajanta & Ellora inspiration.',
          next: 'meera_arch',
        },
        {
          label: 'I will explore the plaza and find the inscriptions.',
          close: true,
        },
      ],
    },
    meera_arch: {
      speaker: 'Archivist Meera',
      sub: 'शिल्प-संग्राहक',
      text:
        'Look up at the horseshoe Chaitya arch framing the pillared mandapa, and the stepped pyramidal shikhara rising from the basalt cliff behind it. Press [T] anytime to watch how the carvings transform between Golden Hour, Sacred Twilight, and Moonlit Night.',
      choices: [
        {
          label: 'Switch to Sacred Twilight right now.',
          action: () => onMoodShift(2),
          close: true,
        },
        {
          label: 'Keep exploring in the current light.',
          close: true,
        },
      ],
    },
    kund: {
      speaker: 'Sacred Lotus Kund',
      sub: 'पद्म कुंड · Inscription I',
      text:
        'Floating brass diyas drift across the still stepwell water. Carved into the red sandstone rim is the First Inscription: "Water remembers the sky, and stone remembers the chisel."',
      onEnter: () => addClue('kund'),
      choices: [
        { label: 'Record the inscription in your journal.', close: true },
      ],
    },
    haveli: {
      speaker: 'Artisan Haveli Blueprint',
      sub: 'वास्तु-शिल्प · Inscription II',
      text:
        'Mounted beside the carved jharokha balcony is a bronze plaque showing how traditional jali cooling screens pair with modern cantilevered glass roofs. Beneath it lies the Second Inscription: "Heritage endures when lived in, not merely remembered."',
      onEnter: () => addClue('haveli'),
      choices: [
        { label: 'Note the architectural inscription.', close: true },
      ],
    },
    sanctum: {
      speaker: 'Kailasa Sanctum Threshold',
      sub: 'गर्भगृह · Inscription III',
      text: () =>
        discoveredClues.has('kund') && discoveredClues.has('haveli')
          ? 'Warm amber light pours from the carved rock-cut sanctum. You place your hand upon the third seal—"From monolithic mountain to living city, the flame remains unbroken." The temple lamps flare to life across the evening sky.'
          : 'The carved basalt threshold hums with quiet warmth. You feel the third inscription awaiting you, though exploring the Lotus Kund and the Artisan Haveli will reveal the full chronicle.',
      onEnter: () => {
        if (discoveredClues.has('kund') && discoveredClues.has('haveli')) addClue('sanctum');
      },
      choices: [
        {
          label: 'Illuminate the temple in Sacred Twilight.',
          action: () => onMoodShift(2),
          close: true,
        },
        {
          label: 'Bathe the city in Golden Hour sunlight.',
          action: () => onMoodShift(1),
          close: true,
        },
        {
          label: 'Step back into the courtyard.',
          close: true,
        },
      ],
    },
  };

  return {
    getNode(id) {
      const node = nodes[id];
      if (!node) return null;
      if (node.onEnter) node.onEnter();
      return {
        ...node,
        text: typeof node.text === 'function' ? node.text() : node.text,
      };
    },
  };
}
