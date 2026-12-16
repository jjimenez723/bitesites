import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProjectIntake from '../components/ProjectIntake';
import Layout from '../site/Layout';

// The free revenue audit request form: where every "audit" button on the site lands.
const preselect = {
  custom: 'Custom AI project', social: 'social_media_management', web: 'web_development',
  recovery: 'ai_automation', followup: 'ai_automation', tracking: 'ai_automation', ai: 'ai_automation', consulting: 'ai_automation'
};

export default function Audit() {
  const [params] = useSearchParams();
  const service = preselect[params.get('service')];
  const [selected, setSelected] = useState(service ? [service] : []);
  return <Layout close={false}><ProjectIntake selectedServices={selected} setSelectedServices={setSelected} /></Layout>;
}
