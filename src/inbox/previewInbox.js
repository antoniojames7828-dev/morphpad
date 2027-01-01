/** Made-up inbox contents. The server step replaces this file. */
export const PREVIEW_INBOX = {
  sections: [
    {
      id: 'followers', title: 'New followers', icon: 'followers', color: '#27a9e0',
      items: [
        { id: 'f1', person: 'p-teo', text: 'started following you', when: '12m' },
        { id: 'f2', person: 'p-ines', text: 'started following you', when: '2h' },
        { id: 'f3', person: 'p-lumi', text: 'followed you back', when: '1d' },
      ],
    },
    {
      id: 'likes', title: 'Likes', icon: 'likes', color: '#ff4d6d',
      items: [
        { id: 'l1', person: 'p-juno', text: 'liked your room 24 times', when: '40m' },
        { id: 'l2', person: 'p-bram', text: 'liked your room', when: '3h' },
      ],
    },
    {
      id: 'requests', title: 'Join requests', icon: 'requests', color: '#12b76a',
      items: [
        { id: 'r1', person: 'p-oren', text: 'wants to join your ruin practice', when: '5m', ask: 'request' },
        { id: 'r2', person: 'p-cleo', text: 'wants to join your night laps', when: '25m', ask: 'request' },
      ],
    },
    {
      id: 'invites', title: 'Game invites', icon: 'invites', color: '#8b6bff',
      items: [
        { id: 'i1', person: 'preview-4', text: 'invited you to street racing, 3 of 8 players', when: '8m', ask: 'invite' },
      ],
    },
    {
      id: 'news', title: 'MorphPad news', icon: 'news', color: '#0b7f92',
      items: [
        { id: 'n1', text: 'Car test is here. Steer with the left stick, or switch to tilt in Profile.', when: 'Today' },
        { id: 'n2', text: 'Say hello to your Inbox. Chats open once you both follow each other.', when: 'Today' },
      ],
    },
  ],
  chats: [
    {
      person: 'p-nadia', unread: 2, when: '3m',
      messages: [['them', 'that last round was close'], ['me', 'two targets short, again'], ['them', 'rematch tonight?'], ['them', 'bram is in too']],
      replies: ['yes! 9 works for me', 'bring the good headphones', 'see you in there'],
    },
    {
      person: 'p-bram', unread: 1, when: '18m',
      messages: [['me', 'did you try tilt steering?'], ['them', 'yes, turned the sensitivity up a bit and it clicked']],
      replies: ['about 1.3 for me', 'ha, same', 'ok off to practise'],
    },
    {
      person: 'p-yuki', unread: 0, when: 'Yesterday',
      messages: [['them', 'my best lap is 0:31.8'], ['me', 'no way'], ['them', 'drift through the long corner and boost out of it']],
      replies: ['it takes practice', 'try the far camera', 'nice!'],
    },
  ],
};
