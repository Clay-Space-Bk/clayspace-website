import { getCurrentYear } from '@/utils/getCurrentYear';
import Link from 'next/link';

const CryptoCopyright = () => {
    return (
        <div className="tp-copyright-2-area tp-copyright-2-border cr-copyright-border">
            <div className="container container-1430">
                <div className="row align-items-center">
                    <div className="col-12">
                        <div className="app-copyright-text text-center z-index-1">
                            <p>© {getCurrentYear()} Copyrights by Clay Space Co. All Rights Reserved. Developed by <Link className="tp-line-white" href="#">Clay Space</Link></p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CryptoCopyright;