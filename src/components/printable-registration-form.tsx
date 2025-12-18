import React from 'react';
import { format } from 'date-fns';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { AspinDimsLogo } from './icons';
import Image from 'next/image';

interface PrintableRegistrationFormProps {
  dog: DogProfile;
  owner: UserProfile;
  admin: UserProfile | null;
  prn: string;
  registrationDate: string;
}

// A simple checkbox component specifically for printing, ensuring it renders correctly.
const PrintCheckbox = ({ checked, label }: { checked: boolean; label: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', marginRight: '1rem', whiteSpace: 'nowrap' }}>
    <div style={{ width: '12px', height: '12px', border: '1px solid #000', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '4px', backgroundColor: '#fff' }}>
      {checked && <span style={{ fontSize: '10px', fontWeight: 'bold' }}>&#10003;</span>}
    </div>
    <span style={{ fontSize: '9pt' }}>{label}</span>
  </div>
);

export const PrintableRegistrationForm = ({ dog, owner, admin, prn, registrationDate }: PrintableRegistrationFormProps) => {
    const firstVaccination = dog.vaccinationRecords?.[0];
    const ownerNameParts = owner.name.split(' ');
    const lastName = ownerNameParts.pop() || '';
    const firstName = ownerNameParts.join(' ');
    const middleName = ''; // Assuming no middle name in UserProfile

    return (
      <div className="registration-form">
        <header className="report-header" style={{ alignItems: 'flex-start' }}>
            <div className="header-left" style={{ gap: '0.5rem' }}>
                {admin?.organizationLogoUrl ? (
                    <Image src={admin.organizationLogoUrl} alt="Organization Logo" width={50} height={50} className="object-contain" />
                ) : (
                    <AspinDimsLogo style={{ height: '50px', width: 'auto' }} />
                )}
            </div>
            <div className="text-center" style={{textAlign: 'center', flexGrow: 1}}>
                <h1 style={{ fontWeight: 'bold', fontSize: '1.5em', margin: 0 }}>PET REGISTRATION</h1>
                <p style={{ margin: 0, fontSize: '0.9em' }}>{admin?.organizationName || 'Municipal Agriculture Office - Municipality of Odiongan'}</p>
            </div>
             <div style={{width: '120px', flexShrink: 0}}> {/* Placeholder to balance header */}
            </div>
        </header>
        
        <table className="info-table client-info" style={{ marginTop: '1.5rem', marginBottom: '1rem' }}>
          <tbody>
            <tr>
              <td colSpan={2}>Registration Date: <span className="form-data">{registrationDate}</span></td>
              <td colSpan={2}>Technician Name: <span className="form-data">{dog.validatedBy}</span></td>
            </tr>
            <tr>
                <td style={{width: '35%'}}>Name of Client: <br /><span className="form-data">{lastName}</span></td>
                <td style={{width: '35%'}}><br /><span className="form-data">{firstName}</span></td>
                <td style={{width: '20%'}}><br /><span className="form-data">{middleName}</span></td>
                <td style={{width: '10%', verticalAlign: 'bottom'}}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                       <span style={{ marginRight: '0.5rem' }}>Gender:</span>
                       <PrintCheckbox checked={false} label="Male"/>
                       <PrintCheckbox checked={false} label="Female"/>
                    </div>
                </td>
            </tr>
            <tr className="sub-labels">
                <td><small>LAST NAME</small></td>
                <td><small>FIRST NAME</small></td>
                <td><small>MIDDLE NAME</small></td>
                <td></td>
            </tr>
            <tr>
                <td>Birthday: <span className="form-data">{owner.clientBirthday ? format(new Date(owner.clientBirthday), 'yyyy-MM-dd') : 'N/A'}</span></td>
                <td>Contact No: <span className="form-data">{owner.phoneNumber}</span></td>
                <td colSpan={2}>Email: <span className="form-data">{owner.email}</span></td>
            </tr>
            <tr>
                <td>Address:</td>
                <td><span className="form-data">{owner.address || '________________'}</span></td>
                <td><span className="form-data">{owner.barangay}</span></td>
                <td><span className="form-data">{owner.city}</span></td>
            </tr>
            <tr className="sub-labels">
                <td></td>
                <td><small>Purok/Sitio/Street</small></td>
                <td><small>Barangay</small></td>
                <td><small>Municipality</small></td>
            </tr>
             <tr>
                <td colSpan={4} style={{paddingTop: '1rem'}}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ marginRight: '1rem' }}>PET ORIGIN:</span>
                        <PrintCheckbox checked={dog.petOrigin === 'Local'} label="LOCAL"/>
                        <PrintCheckbox checked={dog.petOrigin === 'Other'} label="OTHERS (Specify):"/>
                        <span className="form-data">{dog.petOrigin === 'Other' ? dog.petOriginOther : '________________'}</span>
                    </div>
                </td>
             </tr>
              <tr>
                <td colSpan={4}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ marginRight: '1rem' }}>OWNERSHIP:</span>
                        <PrintCheckbox checked={dog.ownershipType === 'Household'} label="HOUSEHOLD"/>
                        <PrintCheckbox checked={dog.ownershipType === 'Community'} label="COMMUNITY"/>
                    </div>
                </td>
             </tr>
          </tbody>
        </table>

        <div className="section-title">PET DETAILS</div>
        <table className="info-table detail-table">
            <tbody>
                <tr>
                    <td style={{width: '50%', verticalAlign: 'top', borderRight: '1px solid #000', paddingRight: '0.5rem'}}>
                        <div style={{display: 'flex', marginBottom: '1rem'}}>
                            <span style={{width: '100px'}}>HABITAT:</span>
                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem'}}>
                                <PrintCheckbox checked={dog.habitat === 'Confined'} label="CAGED"/>
                                <PrintCheckbox checked={dog.habitat === 'Roaming'} label="FREE ROAM"/>
                                <PrintCheckbox checked={false} label="LEASED"/>
                                <PrintCheckbox checked={false} label="HOUSE ONLY"/>
                            </div>
                        </div>
                        <div style={{marginTop: '1rem'}}>PET'S NAME: <span className="form-data">{dog.name}</span></div>
                        <div style={{marginTop: '1rem'}}>DATE OF BIRTH: <span className="form-data">{dog.dateOfBirth}</span></div>
                        <div style={{marginTop: '1rem', display: 'flex'}}>
                            <span style={{width: '100px'}}>SEX:</span>
                            <div>
                                <PrintCheckbox checked={dog.gender === 'Male'} label="MALE"/>
                                <PrintCheckbox checked={dog.gender === 'Female'} label="FEMALE"/>
                            </div>
                        </div>
                        <div style={{marginTop: '1rem', display: 'flex'}}>
                             <span style={{width: '100px'}}>If Female:</span>
                            <div>
                                <PrintCheckbox checked={dog.isPregnant || false} label="Pregnant"/>
                                <PrintCheckbox checked={dog.isLactating || false} label="Lactating with Puppies"/>
                            </div>
                        </div>
                         <div style={{marginTop: '1rem', display: 'flex'}}>
                            <span style={{width: '100px'}}>NEUTERED:</span>
                            <div>
                                <PrintCheckbox checked={dog.isNeutered === true} label="YES"/>
                                <PrintCheckbox checked={dog.isNeutered === false} label="NO"/>
                            </div>
                        </div>
                        <div style={{marginTop: '1rem', display: 'flex', alignItems: 'flex-start'}}>
                             <span style={{width: '100px'}}>TAG:</span>
                             <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem 1rem'}}>
                                <PrintCheckbox checked={dog.tagType === 'Collar'} label="Collar tag"/>
                                <PrintCheckbox checked={dog.tagType === 'Microchip'} label="Microchip"/>
                                <PrintCheckbox checked={dog.tagType === 'Tattoo'} label="Tattoo Code"/>
                                <PrintCheckbox checked={!!dog.tagType && !['Collar', 'Microchip', 'Tattoo'].includes(dog.tagType)} label="Others"/>
                             </div>
                        </div>
                    </td>
                    <td style={{width: '50%', verticalAlign: 'top', paddingLeft: '0.5rem'}}>
                        <div style={{ display: 'flex', marginBottom: '1rem' }}>SPECIES: <PrintCheckbox checked={true} label="Dog"/> <PrintCheckbox checked={false} label="Cat"/></div>
                        <div style={{marginTop: '1rem'}}>BREED: <span className="form-data">{dog.breed}</span></div>
                        <div style={{marginTop: '1rem'}}>ANIMAL COLOR: <span className="form-data">{dog.animalColor}</span></div>
                        <div style={{marginTop: '1rem'}}>WEIGHT (kg): <span className="form-data">{dog.weight}</span></div>
                        <div style={{marginTop: '1rem'}}>Number of Puppies: <span className="form-data">_________</span></div>
                        <div style={{marginTop: '2.5rem'}}>TAG NO.: <span className="form-data">{dog.tagNumber || '________________'}</span></div>
                    </td>
                </tr>
            </tbody>
        </table>
        
        <div className="section-title" style={{borderTop: 'none', borderBottom: 'none'}}>CONTACT WITH OTHER ANIMALS</div>
         <div style={{ border: '1px solid #000', padding: '0.5rem', display: 'flex', justifyContent: 'center', gap: '2rem' }}>
            <PrintCheckbox checked={dog.contactWithOtherAnimals === 'With other pets' || dog.contactWithOtherAnimals === 'With stray animals'} label="FREQUENT"/>
            <PrintCheckbox checked={false} label="SELDOM"/>
            <PrintCheckbox checked={dog.contactWithOtherAnimals === 'None'} label="NEVER"/>
        </div>


         <div className="section-title">VACCINATION SERVICE</div>
         <table className="info-table detail-table">
            <tbody>
                <tr>
                    <td>Date Vaccinated: <span className="form-data">{firstVaccination?.date || '________________'}</span></td>
                    <td>Vaccinated By: <span className="form-data">{firstVaccination?.veterinarian || '________________'}</span></td>
                </tr>
                 <tr>
                    <td>Vaccine Stock No.: <span className="form-data">{firstVaccination?.vaccineStockNumber || '________________'}</span></td>
                    <td>Vaccination Remarks: <span className="form-data">{firstVaccination?.vaccinationRemarks || '________________'}</span></td>
                </tr>
                 <tr>
                    <td colSpan={2}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ marginRight: '1rem' }}>Vaccine Source:</span>
                            <PrintCheckbox checked={false} label="Local Vet"/>
                            <PrintCheckbox checked={true} label="Municipal Office"/>
                            <PrintCheckbox checked={false} label="NGO"/>
                            <PrintCheckbox checked={false} label="Private Clinic"/>
                        </div>
                    </td>
                </tr>
                <tr>
                     <td colSpan={2}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ marginRight: '1rem' }}>Vaccine Type:</span>
                            <PrintCheckbox checked={firstVaccination?.vaccine === 'Anti-Rabies'} label="Anti-Rabies"/>
                            <PrintCheckbox checked={!!firstVaccination && firstVaccination.vaccine !== 'Anti-Rabies'} label="Others"/>
                        </div>
                    </td>
                </tr>
            </tbody>
         </table>

        <div style={{ marginTop: '2rem', borderTop: '1px solid #ccc', paddingTop: '1rem' }}>
            PRN: <strong style={{ fontSize: '1.2em' }}>{prn}</strong>
        </div>
      </div>
    );
};

PrintableRegistrationForm.displayName = 'PrintableRegistrationForm';
