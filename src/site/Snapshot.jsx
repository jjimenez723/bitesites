import React from 'react';
import { MemoryRouter } from 'react-router-dom';

// Lets the build render a page to HTML. Loaded through the same module graph as the pages,
// so their links find this router.
export default function Snapshot({ route, children }) {
  return <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>;
}
