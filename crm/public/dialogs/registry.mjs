/* Maps a data-op name on a button to the dialog it opens. Each dialog module is
   lazy-loaded on first use so initial page boot only parses core shell & views. */
import { operations } from "../views/registry.mjs";

const loaders = new Map();
function lazy(loader, exportName) {
  return async (...args) => {
    let p = loaders.get(loader);
    if (!p) {
      p = loader();
      loaders.set(loader, p);
    }
    const mod = await p;
    return mod[exportName](...args);
  };
}

const loadClients = () => import("./clients.mjs");
const loadSupport = () => import("./support.mjs");
const loadDeals = () => import("./deals.mjs");
const loadTeam = () => import("./team.mjs");
const loadImport = () => import("./import.mjs");
const loadHr = () => import("./hr.mjs");
const loadOwner = () => import("./owner.mjs");

const editContact = lazy(loadClients, "editContactDialog");
const newTicket = lazy(loadSupport, "newTicketDialog");
const kbArticle = lazy(loadOwner, "kbArticleDialog");

export const dialogActions = {
  ...operations.actions,
  create: lazy(loadClients, "createDialog"),
  activity: lazy(loadClients, "activityDialog"),
  assign: lazy(loadClients, "assignmentDialog"),
  history: lazy(loadClients, "historyDialog"),
  editContact,
  edit: editContact,
  reserve: lazy(loadDeals, "reserveDialog"),
  reservation: lazy(loadDeals, "reservationDialog"),
  plot: lazy(loadDeals, "plotDialog"),
  publish: lazy(loadDeals, "publishDialog"),
  staff: lazy(loadTeam, "staffDialog"),
  account: lazy(loadTeam, "accountDialog"),
  setupTotpDialog: lazy(loadTeam, "setupTotpDialog"),
  disableTotpDialog: lazy(loadTeam, "disableTotpDialog"),
  import: lazy(loadImport, "importDialog"),
  newTicket: () => newTicket(""),
  newTicketForCustomer: (leadId) => newTicket(leadId),
  newTicketForLead: (leadId) => newTicket(leadId),
  assignTicket: lazy(loadSupport, "assignTicketDialog"),
  editTicket: lazy(loadSupport, "editTicketDialog"),
  resolveTicket: lazy(loadSupport, "resolveTicketDialog"),
  escalateTicket: lazy(loadSupport, "escalateTicketDialog"),
  taskForTicket: lazy(loadSupport, "taskForTicketDialog"),
  newDirectMessage: lazy(loadSupport, "newDirectMessageDialog"),
  newGroupChannel: lazy(loadSupport, "newGroupChannelDialog"),
  newAnnouncement: lazy(loadSupport, "newAnnouncementDialog"),
  newRequest: lazy(loadSupport, "newRequestDialog"),
  csatTicket: lazy(loadSupport, "csatDialog"),
  editEmployeeProfile: lazy(loadHr, "editEmployeeProfileDialog"),
  reviewRequest: lazy(loadHr, "reviewRequestDialog"),
  adjustLeave: lazy(loadHr, "adjustLeaveDialog"),
  markAttendance: lazy(loadHr, "markAttendanceDialog"),
  seedChecklistDialog: lazy(loadHr, "seedChecklistDialog"),
  newOnboardingItem: lazy(loadHr, "newOnboardingItemDialog"),
  newHrDocument: lazy(loadHr, "newHrDocumentDialog"),
  newRecognition: lazy(loadHr, "newRecognitionDialog"),
  offboardEmployee: lazy(loadHr, "offboardEmployeeDialog"),
  newKbArticle: () => kbArticle(""),
  editKbArticle: kbArticle,
  saveAffiliateDialog: lazy(loadOwner, "saveAffiliateDialog"),
  recordPayoutDialog: lazy(loadOwner, "recordPayoutDialog"),
  mergeLead: lazy(loadOwner, "mergeLeadDialog"),
  erasePii: lazy(loadOwner, "erasePiiDialog"),
  companyOrgQuotaDialog: lazy(loadOwner, "companyOrgQuotaDialog"),
  companyDirectPayoutDialog: lazy(loadOwner, "companyDirectPayoutDialog"),
};
