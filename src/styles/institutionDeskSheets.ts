/**
 * Loads the desk stylesheet for screens rendered inside the campus console.
 *
 * The shared screens (library, store, AI tools, the institute directory) are
 * built on the desk's class vocabulary, and that sheet only loads with the
 * faculty desk. The console hosts those bodies too, so it has to bring the
 * sheet — but the layer stays a desk-owned asset: it is imported here, in
 * `styles/`, exactly the way the desk itself imports it.
 */
import './teacherPortal.css';
import './teacherPortalExtras.css';

export {};
