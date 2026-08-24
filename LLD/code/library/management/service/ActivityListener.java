package library.management.service;

/**
 * Observer for the owner's activity feed. The management service announces every
 * action ("collected ₹1500 from Asha"); listeners react — an on-screen feed, an
 * audit log, a WhatsApp receipt. Decoupled from the operations themselves.
 */
public interface ActivityListener {
    void onActivity(String message);
}
