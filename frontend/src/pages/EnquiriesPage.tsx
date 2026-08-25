import EnquiriesTab from '../components/EnquiriesTab';

export default function EnquiriesPage() {
  return (
    <div>
      <h1 className="page-title">Enquiries</h1>
      <p className="page-subtitle mb-6 max-w-xl">
        People who filled the "interested in joining" form on your public page, not yet registered as members.
      </p>
      <EnquiriesTab />
    </div>
  );
}
