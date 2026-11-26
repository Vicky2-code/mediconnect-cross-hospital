import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, QrCode, Search, Users } from "lucide-react";

import { useAuth } from "../../lib/auth";
import { formatDate } from "../../lib/format";
import { usePatientSearch } from "../../lib/useWorkspace";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
} from "../../components/ui";

export function DoctorPatients() {
  const { user } = useAuth();
  const [term, setTerm] = useState("");
  const [submitted, setSubmitted] = useState("");
  const search = usePatientSearch(submitted);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(term.trim());
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient lookup"
        title="Find a patient."
        description="Search by name, unified ID, email or phone. Results are limited to patients you are permitted to see under your hospital's care relationship or an active consent."
      />

      <form onSubmit={onSubmit} className="flex flex-col gap-3 border-y border-grey-line py-5 sm:flex-row">
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-light" />
          <Input
            aria-label="Search patients"
            placeholder="Name, MC-XXXXXXXX, email or phone"
            className="h-11 pl-10"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={!term.trim()}>
          Search records
        </Button>
      </form>

      <div className="mt-6">
        {!submitted && (
          <EmptyState
            icon={<Users aria-hidden="true" className="h-4 w-4" />}
            title="Search to begin"
            description="Enter a patient's unified ID from their QR card, or part of their name. Every lookup is recorded in the audit trail."
          />
        )}

        {search.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="border border-grey-line bg-white px-5 py-4">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="mt-2 h-3 w-1/4" />
              </div>
            ))}
          </div>
        )}

        {search.isError && (
          <ErrorState
            title="Search unavailable"
            message="The patient service could not complete this search. Check the API connection and try again."
            onRetry={() => search.refetch()}
          />
        )}

        {search.data && search.data.results.length === 0 && (
          <EmptyState
            icon={<QrCode aria-hidden="true" className="h-4 w-4" />}
            title="No matching patients"
            description={`No record matched “${submitted}”. Check the spelling or the unified ID, or ask the patient to show their QR card.`}
            action={<Button variant="secondary" size="sm" onClick={() => { setTerm(""); setSubmitted(""); }}>Clear search</Button>}
          />
        )}

        {search.data && search.data.results.length > 0 && (
          <>
            <p className="mb-3 text-[12px] text-grey-light">
              {search.data.count} result{search.data.count === 1 ? "" : "s"} for “{submitted}”
              {user?.role === "nurse" ? " · read-only clinical access" : ""}
            </p>
            <div className="table-wrap border border-grey-line bg-white">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Unified ID</th>
                    <th>Age / gender</th>
                    <th>Blood group</th>
                    <th>Last visit</th>
                    <th>Hospital</th>
                    <th><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {search.data.results.map((patient) => (
                    <tr key={patient.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={patient.full_name} src={patient.photo} size="sm" />
                          <div>
                            <p className="font-semibold">{patient.full_name}</p>
                            <p className="text-[11px] text-grey-light">{patient.phone || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-[11px] text-blue">{patient.unified_id}</td>
                      <td>
                        {patient.age ?? "—"}{patient.age ? " yrs" : ""}
                        <span className="block text-[11px] text-grey-light">{patient.gender_display}</span>
                      </td>
                      <td>{patient.blood_group || "—"}</td>
                      <td>{formatDate(patient.last_visit)}</td>
                      <td>{patient.hospital_name || "—"}</td>
                      <td>
                        <Link
                          to={`/app/doctor/patients/${patient.id}`}
                          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
                        >
                          Open <ArrowRight aria-hidden="true" className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}
